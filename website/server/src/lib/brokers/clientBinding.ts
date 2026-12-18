import crypto from 'crypto';

/**
 * Brokers whose account identity is represented by a customer/client ID or code.
 * Non-client-ID brokers (e.g. delta_exchange API key/secret, bullforce account tag)
 * are excluded so users do not falsely collide on UI display aliases.
 */
export const CLIENT_ID_BROKERS = new Set([
  'dhan',
  'angelone',
  'zerodha',
  'groww',
  '5paisa',
]);

export function normalizeBrokerId(rawBroker: unknown): string {
  return typeof rawBroker === 'string' ? rawBroker.trim().toLowerCase() : '';
}

export function requiresBrokerClientId(broker: string): boolean {
  return CLIENT_ID_BROKERS.has(normalizeBrokerId(broker));
}

export function normalizeBrokerClientId(rawClientId: unknown): string | null {
  if (typeof rawClientId !== 'string' && typeof rawClientId !== 'number') {
    return null;
  }
  const cleaned = String(rawClientId).trim().replace(/\s+/g, '').toUpperCase();
  return cleaned.length > 0 ? cleaned : null;
}

export function hashOwnerEmail(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

export interface ExistingClientBinding {
  id: string;
  broker: string;
  normalizedClientId: string;
  userId: string | null;
  ownerEmailHash: string;
  isVerified: boolean;
}

export type ClaimDecision =
  | {
      allowed: true;
      mode: 'create' | 'keep' | 'reattach_deleted_same_email' | 'replace_unverified';
    }
  | {
      allowed: false;
      status: 409;
      code: 'CLIENT_ID_ALREADY_BOUND' | 'USER_CLIENT_ID_LOCKED';
      error: string;
    };

export function evaluateBrokerClientClaim(params: {
  broker: string;
  normalizedClientId: string;
  currentUserId: string;
  currentEmailHash: string;
  bindingByClientId: ExistingClientBinding | null;
  bindingByUserBroker: ExistingClientBinding | null;
  legacyOtherConnectionExists?: boolean;
}): ClaimDecision {
  const {
    broker,
    normalizedClientId,
    currentUserId,
    currentEmailHash,
    bindingByClientId,
    bindingByUserBroker,
    legacyOtherConnectionExists = false,
  } = params;

  if (legacyOtherConnectionExists) {
    return {
      allowed: false,
      status: 409,
      code: 'CLIENT_ID_ALREADY_BOUND',
      error: 'This broker Client ID is already linked to another RiskRule account. Each Client ID can only be used with one email account.',
    };
  }

  if (bindingByClientId) {
    const ownedByCurrentUser = bindingByClientId.userId !== null && bindingByClientId.userId === currentUserId;
    const ownedBySameDeletedEmail =
      bindingByClientId.userId === null && bindingByClientId.ownerEmailHash === currentEmailHash;

    if (!ownedByCurrentUser && !ownedBySameDeletedEmail) {
      return {
        allowed: false,
        status: 409,
        code: 'CLIENT_ID_ALREADY_BOUND',
        error: 'This broker Client ID is already linked to another RiskRule account. Each Client ID can only be used with one email account.',
      };
    }

    if (
      bindingByUserBroker &&
      bindingByUserBroker.id !== bindingByClientId.id &&
      bindingByUserBroker.isVerified &&
      bindingByUserBroker.normalizedClientId !== normalizedClientId
    ) {
      return {
        allowed: false,
        status: 409,
        code: 'USER_CLIENT_ID_LOCKED',
        error: `Your account is already linked to Client ID ${bindingByUserBroker.normalizedClientId} for ${broker}. Each account can only use one Client ID per broker.`,
      };
    }

    if (ownedBySameDeletedEmail) {
      return { allowed: true, mode: 'reattach_deleted_same_email' };
    }
    return { allowed: true, mode: 'keep' };
  }

  if (bindingByUserBroker) {
    if (bindingByUserBroker.normalizedClientId === normalizedClientId) {
      return { allowed: true, mode: 'keep' };
    }
    if (bindingByUserBroker.isVerified) {
      return {
        allowed: false,
        status: 409,
        code: 'USER_CLIENT_ID_LOCKED',
        error: `Your account is already linked to Client ID ${bindingByUserBroker.normalizedClientId} for ${broker}. Each account can only use one Client ID per broker.`,
      };
    }
    return { allowed: true, mode: 'replace_unverified' };
  }

  return { allowed: true, mode: 'create' };
}

export function isPrismaUniqueConstraintError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';
}

