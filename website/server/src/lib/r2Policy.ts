export const R2_ASSET_CATEGORIES = ['PLAYBOOK', 'REPORT', 'SCREENSHOT', 'BRANDING', 'ARCHIVE'] as const;
export type R2AssetCategory = (typeof R2_ASSET_CATEGORIES)[number];

const MB = 1024 * 1024;

export interface R2CategoryRule {
  maxBytes: number;
  allowedMimeTypes: readonly string[];
}

export const R2_CATEGORY_RULES: Record<R2AssetCategory, R2CategoryRule> = {
  SCREENSHOT: {
    maxBytes: 10 * MB,
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
  },
  BRANDING: {
    maxBytes: 5 * MB,
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
  },
  PLAYBOOK: {
    maxBytes: 50 * MB,
    allowedMimeTypes: [
      'application/pdf',
      'text/csv',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/png',
      'image/jpeg',
      'image/webp',
      'video/mp4',
    ],
  },
  REPORT: {
    maxBytes: 25 * MB,
    allowedMimeTypes: ['application/pdf', 'text/csv'],
  },
  ARCHIVE: {
    maxBytes: 100 * MB,
    allowedMimeTypes: ['application/gzip', 'application/json'],
  },
};

export function isValidR2Category(value: string): value is R2AssetCategory {
  return (R2_ASSET_CATEGORIES as readonly string[]).includes(value);
}

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function sanitizeUploadFileName(fileName: string): string {
  const base = (fileName || 'file')
    .replace(/^.*[\\/]/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .slice(0, 80);
  if (!base || base === '.' || base === '..') {
    return 'asset.bin';
  }
  return base;
}

/**
 * Constructs a strict tenant-prefixed R2 object key. Rejects path traversal or malformed IDs.
 */
export function buildOrgR2Key(params: {
  orgId: string;
  category: R2AssetCategory;
  ownerId: string;
  assetId: string;
  fileName: string;
}): string {
  if (!SAFE_SEGMENT_REGEX.test(params.orgId)) {
    throw new Error('Invalid organizationId for R2 key');
  }
  if (!SAFE_SEGMENT_REGEX.test(params.ownerId)) {
    throw new Error('Invalid ownerId for R2 key');
  }
  if (!SAFE_SEGMENT_REGEX.test(params.assetId)) {
    throw new Error('Invalid assetId for R2 key');
  }
  if (!isValidR2Category(params.category)) {
    throw new Error(`Unsupported R2 category: ${params.category}`);
  }
  const safeName = sanitizeUploadFileName(params.fileName);
  return `orgs/${params.orgId}/${params.category.toLowerCase()}/${params.ownerId}/${params.assetId}-${safeName}`;
}

export function isKeyOwnedByOrg(r2Key: string, orgId: string): boolean {
  if (!SAFE_SEGMENT_REGEX.test(orgId)) return false;
  return r2Key.startsWith(`orgs/${orgId}/`) && !r2Key.includes('..');
}

export interface UploadValidationInput {
  category: string;
  mimeType: string;
  sizeBytes: number;
  storageUsedBytes: bigint | number;
  storageLimitBytes: bigint | number;
}

export function validateR2UploadRequest(input: UploadValidationInput): { ok: true } | { ok: false; error: string } {
  if (!isValidR2Category(input.category)) {
    return { ok: false, error: 'Invalid asset category' };
  }
  const rule = R2_CATEGORY_RULES[input.category];
  if (!rule.allowedMimeTypes.includes(input.mimeType)) {
    return { ok: false, error: `MIME type '${input.mimeType}' is not allowed for ${input.category}` };
  }
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes <= 0) {
    return { ok: false, error: 'File size must be a positive integer in bytes' };
  }
  if (input.sizeBytes > rule.maxBytes) {
    return {
      ok: false,
      error: `File size exceeds maximum of ${Math.round(rule.maxBytes / MB)} MB for ${input.category}`,
    };
  }
  const nextUsed = BigInt(input.storageUsedBytes) + BigInt(input.sizeBytes);
  if (nextUsed > BigInt(input.storageLimitBytes)) {
    return { ok: false, error: 'Organization Cloudflare R2 storage quota exceeded' };
  }
  return { ok: true };
}
