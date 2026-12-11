import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildOrgR2Key,
  isKeyOwnedByOrg,
  sanitizeUploadFileName,
  validateR2UploadRequest,
} from '../../src/lib/r2Policy';

test('buildOrgR2Key creates strict tenant-isolated key and blocks traversal', () => {
  const key = buildOrgR2Key({
    orgId: '11111111-aaaa-bbbb-cccc-000000000001',
    category: 'SCREENSHOT',
    ownerId: '22222222-aaaa-bbbb-cccc-000000000002',
    assetId: 'asset-9999',
    fileName: '../../evil/trade chart (1).png',
  });

  assert.equal(
    key,
    'orgs/11111111-aaaa-bbbb-cccc-000000000001/screenshot/22222222-aaaa-bbbb-cccc-000000000002/asset-9999-trade_chart__1_.png',
  );
  assert.equal(isKeyOwnedByOrg(key, '11111111-aaaa-bbbb-cccc-000000000001'), true);
  assert.equal(isKeyOwnedByOrg(key, '99999999-aaaa-bbbb-cccc-000000000009'), false);
  assert.equal(isKeyOwnedByOrg('orgs/org1/../org2/file.png', 'org1'), false);

  assert.throws(() =>
    buildOrgR2Key({
      orgId: '../other',
      category: 'PLAYBOOK',
      ownerId: 'user-1234',
      assetId: 'asset-1234',
      fileName: 'guide.pdf',
    }),
  );
});

test('sanitizeUploadFileName strips directories and unsafe characters', () => {
  assert.equal(sanitizeUploadFileName('C:\\fakepath\\playbook..v2.pdf'), 'playbook.v2.pdf');
  assert.equal(sanitizeUploadFileName('..'), 'asset.bin');
});

test('validateR2UploadRequest enforces MIME, file size cap, and org storage quota', () => {
  const ok = validateR2UploadRequest({
    category: 'SCREENSHOT',
    mimeType: 'image/webp',
    sizeBytes: 512_000,
    storageUsedBytes: 1_000_000,
    storageLimitBytes: 5_000_000,
  });
  assert.deepEqual(ok, { ok: true });

  const badMime = validateR2UploadRequest({
    category: 'SCREENSHOT',
    mimeType: 'application/x-msdownload',
    sizeBytes: 1024,
    storageUsedBytes: 0,
    storageLimitBytes: 5_000_000,
  });
  assert.equal(badMime.ok, false);

  const tooBig = validateR2UploadRequest({
    category: 'SCREENSHOT',
    mimeType: 'image/png',
    sizeBytes: 15 * 1024 * 1024,
    storageUsedBytes: 0,
    storageLimitBytes: 100 * 1024 * 1024,
  });
  assert.equal(tooBig.ok, false);

  const quotaExceeded = validateR2UploadRequest({
    category: 'PLAYBOOK',
    mimeType: 'application/pdf',
    sizeBytes: 2 * 1024 * 1024,
    storageUsedBytes: 4 * 1024 * 1024,
    storageLimitBytes: 5 * 1024 * 1024,
  });
  assert.equal(quotaExceeded.ok, false);
});
