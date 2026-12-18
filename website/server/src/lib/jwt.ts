import jwt from 'jsonwebtoken';
import { config } from '../config/env';

/**
 * The ONLY place that signs or verifies access tokens.
 * The raw signing key is intentionally not exported from anywhere.
 */

export interface AccessTokenPayload {
  userId: string;
  /** Token version. Must match users.token_version, which allows forced revocation. */
  v: number;
  /** Optional organization scope for Org Portal sessions. Omitted on standalone B2C tokens. */
  orgId?: string;
}

interface VerifiedAccessToken extends AccessTokenPayload {
  /** Verified expiration in milliseconds since the Unix epoch. */
  expiresAt: number;
}

export const ACCESS_TOKEN_TTL = '7d';

export function signAccessToken(user: { id: string; tokenVersion: number; orgId?: string | null }): string {
  const payload: AccessTokenPayload = {
    userId: user.id,
    v: user.tokenVersion,
    ...(user.orgId ? { orgId: user.orgId } : {}),
  };

  return jwt.sign(payload, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
  });
}

/**
 * Throws if the token is invalid, expired, has the wrong algorithm/issuer/audience,
 * or lacks the mandatory `v` claim (tokens without `v` used to bypass revocation).
 */
export function verifyAccessToken(token: string): VerifiedAccessToken {
  const decoded = jwt.verify(token, config.jwtSecret, {
    algorithms: ['HS256'],
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
  }) as Partial<AccessTokenPayload> & { exp?: number };

  if (typeof decoded.userId !== 'string' || !decoded.userId) {
    throw new Error('Malformed token: missing userId');
  }
  if (typeof decoded.v !== 'number' || !Number.isInteger(decoded.v)) {
    throw new Error('Malformed token: missing token version');
  }
  if (typeof decoded.exp !== 'number' || !Number.isSafeInteger(decoded.exp * 1000)) {
    throw new Error('Malformed token: missing or invalid expiration');
  }
  const result: VerifiedAccessToken = { userId: decoded.userId, v: decoded.v, expiresAt: decoded.exp * 1000 };
  if (typeof decoded.orgId === 'string' && decoded.orgId.length > 0) {
    result.orgId = decoded.orgId;
  }
  return result;
}
