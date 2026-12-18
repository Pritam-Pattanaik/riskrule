import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { requireOrgContext } from '../middleware/orgAccess';
import { vaultRateLimiter } from '../middleware/rateLimiters';
import {
  VaultError,
  confirmOrgUpload,
  deleteOrgAssetById,
  getOrgAssetSignedReadUrl,
  requestOrgUploadUrl,
} from '../services/r2VaultService';
import { invalidateOrgDataCache } from '../lib/runtimeCache';

const router = Router();
router.use(vaultRateLimiter);

const uploadUrlSchema = z.object({
  category: z.enum(['PLAYBOOK', 'REPORT', 'SCREENSHOT', 'BRANDING', 'ARCHIVE']),
  title: z.string().trim().min(1).max(140),
  fileName: z.string().trim().min(1).max(120),
  mimeType: z.string().trim().min(3).max(100),
  sizeBytes: z.number().int().positive().max(25 * 1024 * 1024, 'Max file size is 25 MB'),
  batchId: z.string().uuid().optional().nullable(),
});

// POST /api/org/vault/upload-url
router.post('/upload-url', authenticate, requireOrgContext, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const parsed = uploadUrlSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    const result = await requestOrgUploadUrl({
      orgId: req.orgId!,
      userId: req.userId!,
      orgRole: req.orgRole!,
      assignedBatchIds: req.assignedBatchIds ?? [],
      ...parsed.data,
    });

    res.status(201).json(result);
  } catch (err: any) {
    if (err instanceof VaultError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to generate upload URL' });
  }
});

const confirmSchema = z.object({
  assetId: z.string().uuid(),
});

// POST /api/org/vault/confirm
router.post('/confirm', authenticate, requireOrgContext, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const parsed = confirmSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    const confirmed = await confirmOrgUpload({
      orgId: req.orgId!,
      userId: req.userId!,
      orgRole: req.orgRole!,
      assetId: parsed.data.assetId,
    });

    invalidateOrgDataCache(req.orgId!);
    res.json({ asset: confirmed });
  } catch (err: any) {
    if (err instanceof VaultError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to confirm upload' });
  }
});

// GET /api/org/vault/assets
router.get('/assets', authenticate, requireOrgContext, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;

    let visibleBatchIds: string[] | undefined;
    if (req.orgRole === 'TEACHER') {
      visibleBatchIds = req.assignedBatchIds ?? [];
    } else if (req.orgRole === 'STUDENT') {
      const enrolled = await prisma.batchStudent.findMany({
        where: { member: { organizationId: req.orgId!, userId: req.userId! } },
        select: { batchId: true },
      });
      visibleBatchIds = enrolled.map((e) => e.batchId);
    }

    const assets = await prisma.orgAsset.findMany({
      where: {
        organizationId: req.orgId!,
        status: 'ACTIVE',
        ...(category ? { category } : {}),
        ...(batchId ? { batchId } : {}),
        ...(visibleBatchIds !== undefined
          ? {
              OR: [
                { batchId: null, category: { not: 'SCREENSHOT' } },
                { uploadedById: req.userId! },
                ...(visibleBatchIds.length > 0 ? [{ batchId: { in: visibleBatchIds } }] : []),
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        category: true,
        title: true,
        mimeType: true,
        sizeBytes: true,
        batchId: true,
        uploadedById: true,
        createdAt: true,
      },
    });

    res.json({ assets });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch vault assets' });
  }
});

// GET /api/org/vault/:id/url
router.get('/:id/url', authenticate, requireOrgContext, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await getOrgAssetSignedReadUrl({
      orgId: req.orgId!,
      userId: req.userId!,
      orgRole: req.orgRole!,
      assignedBatchIds: req.assignedBatchIds ?? [],
      assetId: String(req.params.id),
    });
    res.json(result);
  } catch (err: any) {
    if (err instanceof VaultError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to generate download URL' });
  }
});

// DELETE /api/org/vault/:id
router.delete('/:id', authenticate, requireOrgContext, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await deleteOrgAssetById({
      orgId: req.orgId!,
      userId: req.userId!,
      orgRole: req.orgRole!,
      assetId: String(req.params.id),
    });
    invalidateOrgDataCache(req.orgId!);
    res.json({ success: true });
  } catch (err: any) {
    if (err instanceof VaultError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to delete asset' });
  }
});

export default router;
