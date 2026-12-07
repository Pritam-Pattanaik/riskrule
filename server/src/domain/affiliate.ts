export const COMMISSION_PERCENT = 20;

export function commissionInRupees(price: number, percent = COMMISSION_PERCENT): number {
  return Math.round((price * percent) / 100);
}

function extractPrefix(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const clean = raw.trim().replace(/[^a-zA-Z]/g, '').toUpperCase();
  if (clean.length < 3 || clean.startsWith('TEST')) return null;
  return clean.slice(0, 6);
}

// Helper to generate a unique, clean referral code
export function generateReferralCode(fullName?: string | null, email?: string | null): string {
  const emailLocal = email ? email.split('@')[0] : null;
  const prefix = extractPrefix(fullName) || extractPrefix(emailLocal) || 'RISK';
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${randomSuffix}`;
}
