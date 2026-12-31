import crypto from 'crypto';
import { prisma } from '../db';
import {
  createPresignedGetUrl,
  createPresignedPutUrl,
  deleteR2Object,
  headR2Object,
  isR2Configured,
} from '../lib/r2';
import {
  R2AssetCategory,
  buildOrgR2Key,
  isKeyOwnedByOrg,
  validateR2UploadRequest,
} from '../lib/r2Policy';

const UPLOAD_URL_SECONDS = 60;

export class VaultError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function requestOrgUploadUrl(params: {
  orgId: string;
  userId: string;
  orgRole: string;
  assignedBatchIds: string[];
  batchId?: string | null;
  category: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}) {
  if (!isR2Configured()) {
    throw new VaultError(503, 'Cloudflare R2 storage is not configured on this server.');
  }

  if (params.category === 'PLAYBOOK' && !['ORG_OWNER', 'ORG_ADMIN', 'TEACHER'].includes(params.orgRole)) {
    throw new VaultError(403, 'Only organization admins or teachers may upload curriculum playbooks.');
  }
  if (params.category === 'BRANDING' && !['ORG_OWNER', 'ORG_ADMIN'].includes(params.orgRole)) {
    throw new VaultError(403, 'Only organization owners or admins may update branding assets.');
  }

  if (params.batchId) {
    const batch = await prisma.batch.findFirst({
      where: { id: params.batchId, organizationId: params.orgId },
      select: { id: true },
    });
    if (!batch) {
      throw new VaultError(404, 'Target batch not found in this organization.');
    }
    if (params.orgRole === 'TEACHER' && !params.assignedBatchIds.includes(params.batchId)) {
      throw new VaultError(403, 'Cannot upload resources to an unassigned batch.');
    }
  }

  const org = await prisma.organization.findUnique({
    where: { id: params.orgId },
    select: { storageUsedBytes: true, storageLimitBytes: true },
  });
  if (!org) {
    throw new VaultError(404, 'Organization not found.');
  }

  const check = validateR2UploadRequest({
    category: params.category,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    storageUsedBytes: org.storageUsedBytes,
    storageLimitBytes: org.storageLimitBytes,
  });
  if (!check.ok) {
    throw new VaultError(400, check.error);
  }

  const assetId = crypto.randomUUID();
  const r2Key = buildOrgR2Key({
    orgId: params.orgId,
    category: params.category as R2AssetCategory,
    ownerId: params.userId,
    assetId,
    fileName: params.fileName,
  });

  const uploadUrl = await createPresignedPutUrl(r2Key, params.mimeType, UPLOAD_URL_SECONDS);
  const asset = await prisma.orgAsset.create({
    data: {
      id: assetId,
      organizationId: params.orgId,
      batchId: params.batchId || null,
      uploadedById: params.userId,
      category: params.category,
      title: params.title.trim().slice(0, 140),
      r2Key,
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
      status: 'PENDING',
    },
  });

  return {
    assetId: asset.id,
    r2Key: asset.r2Key,
    uploadUrl,
    uploadHeaders: { 'Content-Type': params.mimeType, 'If-None-Match': '*' },
    expiresInSeconds: UPLOAD_URL_SECONDS,
  };
}

export async function confirmOrgUpload(params: {
  orgId: string;
  userId: string;
  orgRole: string;
  assetId: string;
}) {
  if (!isR2Configured()) {
    throw new VaultError(503, 'Cloudflare R2 storage is not configured.');
  }

  const asset = await prisma.orgAsset.findUnique({ where: { id: params.assetId } });
  if (!asset || asset.organizationId !== params.orgId || !isKeyOwnedByOrg(asset.r2Key, params.orgId)) {
    throw new VaultError(404, 'Asset not found in this organization.');
  }

  const isPrivileged = params.orgRole === 'ORG_OWNER' || params.orgRole === 'ORG_ADMIN';
  if (asset.uploadedById !== params.userId && !isPrivileged) {
    throw new VaultError(403, 'Forbidden: cannot confirm another member upload.');
  }

  if (asset.status === 'ACTIVE') {
    return asset;
  }

  const head = await headR2Object(asset.r2Key);
  if (!head.exists) {
    throw new VaultError(400, 'File has not been uploaded to Cloudflare R2 yet.');
  }

  const confirmed = await prisma.$transaction(async (tx) => {
    // Use the same lock order as deletion and organization billing.
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${params.orgId}::uuid FOR UPDATE`;
    const current = await tx.orgAsset.findUnique({ where: { id: asset.id } });
    if (!current) throw new VaultError(404, 'Asset not found in this organization.');
    if (current.status === 'ACTIVE') return current;

    const org = await tx.organization.findUnique({
      where: { id: params.orgId },
      select: { storageUsedBytes: true, storageLimitBytes: true },
    });
    if (!org) throw new VaultError(404, 'Organization not found.');

    const verifiedBytes = head.contentLength;
    const check = validateR2UploadRequest({
      category: current.category,
      mimeType: current.mimeType,
      sizeBytes: verifiedBytes,
      storageUsedBytes: org.storageUsedBytes,
      storageLimitBytes: org.storageLimitBytes,
    });
    if (!check.ok) throw new VaultError(400, check.error);

    const flipped = await tx.orgAsset.updateMany({
      where: { id: asset.id, status: 'PENDING' },
      data: { status: 'ACTIVE', sizeBytes: verifiedBytes },
    });
    if (flipped.count === 1) {
      await tx.organization.update({
        where: { id: params.orgId },
        data: {
          storageUsedBytes: { increment: BigInt(verifiedBytes) },
          updatedAt: new Date(),
        },
      });
    }

    return tx.orgAsset.findUnique({ where: { id: asset.id } });
  });

  return confirmed;
}

export async function getOrgAssetSignedReadUrl(params: {
  orgId: string;
  userId: string;
  orgRole: string;
  assignedBatchIds: string[];
  assetId: string;
}) {
  if (!isR2Configured()) {
    throw new VaultError(503, 'Cloudflare R2 storage is not configured.');
  }

  const asset = await prisma.orgAsset.findUnique({ where: { id: params.assetId } });
  if (!asset || asset.organizationId !== params.orgId || !isKeyOwnedByOrg(asset.r2Key, params.orgId)) {
    throw new VaultError(404, 'Asset not found.');
  }
  if (asset.status !== 'ACTIVE') {
    throw new VaultError(400, 'Asset upload is not finalized.');
  }

  if (asset.batchId) {
    if (params.orgRole === 'TEACHER' && !params.assignedBatchIds.includes(asset.batchId)) {
      throw new VaultError(403, 'Asset belongs to an unassigned batch.');
    }
    if (params.orgRole === 'STUDENT') {
      const enrolled = await prisma.batchStudent.findFirst({
        where: {
          batchId: asset.batchId,
          member: { organizationId: params.orgId, userId: params.userId },
        },
        select: { id: true },
      });
      if (!enrolled && asset.uploadedById !== params.userId) {
        throw new VaultError(403, 'Asset belongs to a batch you are not enrolled in.');
      }
    }
  } else if (asset.category === 'SCREENSHOT' && params.orgRole === 'STUDENT' && asset.uploadedById !== params.userId) {
    throw new VaultError(403, 'Cannot view another student screenshot.');
  }

  const downloadUrl = await createPresignedGetUrl(asset.r2Key, 300);
  return { assetId: asset.id, downloadUrl, expiresInSeconds: 300 };
}

export async function deleteOrgAssetById(params: {
  orgId: string;
  userId: string;
  orgRole: string;
  assetId: string;
}) {
  const asset = await prisma.orgAsset.findUnique({ where: { id: params.assetId } });
  if (!asset || asset.organizationId !== params.orgId || !isKeyOwnedByOrg(asset.r2Key, params.orgId)) {
    throw new VaultError(404, 'Asset not found.');
  }

  const canDelete =
    params.orgRole === 'ORG_OWNER' ||
    params.orgRole === 'ORG_ADMIN' ||
    asset.uploadedById === params.userId;
  if (!canDelete) {
    throw new VaultError(403, 'Forbidden: insufficient permissions to delete this asset.');
  }

  if (!isR2Configured()) throw new VaultError(503, 'Cloudflare R2 storage is not configured.');

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${params.orgId}::uuid FOR UPDATE`;
    const current = await tx.orgAsset.findUnique({ where: { id: asset.id } });
    if (!current) return;
    if (Date.now() - current.createdAt.getTime() < UPLOAD_URL_SECONDS * 1000) {
      throw new VaultError(409, 'This file can be removed after its upload link expires. Try again in a moment.');
    }
    try {
      await deleteR2Object(current.r2Key);
    } catch {
      throw new VaultError(502, 'Could not remove this file from storage. Try again.');
    }
    await tx.orgAsset.delete({ where: { id: current.id } });
    if (current.status === 'ACTIVE' && current.sizeBytes > 0) {
      const org = await tx.organization.findUnique({
        where: { id: params.orgId },
        select: { storageUsedBytes: true },
      });
      const currentUsed = org?.storageUsedBytes ?? BigInt(0);
      const nextUsed = currentUsed > BigInt(current.sizeBytes) ? currentUsed - BigInt(current.sizeBytes) : BigInt(0);
      await tx.organization.update({
        where: { id: params.orgId },
        data: { storageUsedBytes: nextUsed, updatedAt: new Date() },
      });
    }
  });
}
