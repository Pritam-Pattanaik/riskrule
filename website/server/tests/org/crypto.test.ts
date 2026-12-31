import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { ConfigError, loadConfig } from '../../src/config/env';
import {
  decryptSecret,
  encryptOptionalSecret,
  encryptSecret,
  isEncryptedSecret,
  maskSecret,
  sanitizeBrokerConnection,
} from '../../src/lib/crypto';

const noWarn = () => {};
const VALID_JWT = crypto.randomBytes(48).toString('base64url');
const VALID_CSRF = crypto.randomBytes(48).toString('base64url');
const VALID_BROKER_KEY = crypto.randomBytes(48).toString('base64url');

test('loadConfig rejects weak BROKER_ENCRYPTION_KEY and key reuse', () => {
  assert.throws(
    () =>
      loadConfig(
        {
          NODE_ENV: 'production',
          JWT_SECRET: VALID_JWT,
          CSRF_SECRET: VALID_CSRF,
          BROKER_ENCRYPTION_KEY: 'too-short',
        },
        noWarn,
      ),
    ConfigError,
  );

  assert.throws(
    () =>
      loadConfig(
        {
          NODE_ENV: 'production',
          JWT_SECRET: VALID_JWT,
          CSRF_SECRET: VALID_CSRF,
          BROKER_ENCRYPTION_KEY: VALID_JWT,
        },
        noWarn,
      ),
    /must be different/,
  );

  const cfg = loadConfig(
    {
      NODE_ENV: 'production',
      JWT_SECRET: VALID_JWT,
      CSRF_SECRET: VALID_CSRF,
      BROKER_ENCRYPTION_KEY: VALID_BROKER_KEY,
    },
    noWarn,
  );
  assert.equal(cfg.brokerEncryptionKey, VALID_BROKER_KEY);
});

test('encryptSecret and decryptSecret round-trip with random IVs', () => {
  const secret = 'dhan_live_secret_token_12345';
  const encA = encryptSecret(secret, VALID_BROKER_KEY);
  const encB = encryptSecret(secret, VALID_BROKER_KEY);

  assert.ok(isEncryptedSecret(encA));
  assert.ok(isEncryptedSecret(encB));
  assert.notEqual(encA, encB, 'Each encryption must use a fresh random IV');
  assert.equal(decryptSecret(encA, VALID_BROKER_KEY), secret);
  assert.equal(decryptSecret(encB, VALID_BROKER_KEY), secret);
});

test('encryptSecret fails closed without key material', () => {
  assert.throws(() => encryptSecret('my-secret', ''), /missing or too short/);
});

test('decryptSecret rejects tampered ciphertext and wrong key', () => {
  const enc = encryptSecret('angel-api-key', VALID_BROKER_KEY);
  const parts = enc.split(':');
  // Flip one character in ciphertext
  const last = parts[parts.length - 1];
  const flipped = (last[0] === 'A' ? 'B' : 'A') + last.slice(1);
  parts[parts.length - 1] = flipped;
  const tampered = parts.join(':');

  assert.throws(() => decryptSecret(tampered, VALID_BROKER_KEY));

  const wrongKey = crypto.randomBytes(48).toString('base64url');
  assert.throws(() => decryptSecret(enc, wrongKey));
});

test('decryptSecret preserves legacy plaintext rows seamlessly', () => {
  assert.equal(decryptSecret('legacy-plaintext-key', VALID_BROKER_KEY), 'legacy-plaintext-key');
  assert.equal(encryptOptionalSecret('', VALID_BROKER_KEY), null);
  assert.equal(decryptSecret(null, VALID_BROKER_KEY), null);
});

test('maskSecret and sanitizeBrokerConnection never expose credentials', () => {
  assert.equal(maskSecret('abcd'), '••••');
  assert.equal(maskSecret('secret-9876'), '••••9876');

  const safe = sanitizeBrokerConnection({
    id: 'conn-1',
    broker: 'dhan',
    clientId: '110022',
    apiKey: 'enc:v1:abc:def:ghi',
    apiSecret: 'super-secret',
    accessToken: 'jwt-token',
    refreshToken: 'refresh-token',
    metadata: '{"totpSecret":"XYZ"}',
    isActive: true,
  });

  assert.equal((safe as Record<string, unknown>).apiKey, undefined);
  assert.equal((safe as Record<string, unknown>).apiSecret, undefined);
  assert.equal((safe as Record<string, unknown>).accessToken, undefined);
  assert.equal((safe as Record<string, unknown>).refreshToken, undefined);
  assert.equal((safe as Record<string, unknown>).metadata, undefined);
  assert.equal(safe.hasApiKey, true);
  assert.equal(safe.hasAccessToken, true);
});
