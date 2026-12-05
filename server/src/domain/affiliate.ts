export const COMMISSION_PERCENT = 20;

export function commissionInRupees(price: number, percent = COMMISSION_PERCENT): number {
  return Math.round((price * percent) / 100);
}

// Helper to generate a unique, clean referral code
export function generateReferralCode(fullName?: string | null, email?: string | null): string {
  let prefix = 'RISK';
  if (fullName && fullName.trim()) {
    const clean = fullName.trim().replace(/[^a-zA-Z]/g, '').toUpperCase();
    if (clean.length >= 3) {
      prefix = clean.slice(0, 6);
    }
  } else if (email && email.trim()) {
    const clean = email.split('@')[0].replace(/[^a-zA-Z]/g, '').toUpperCase();
    if (clean.length >= 3) {
      prefix = clean.slice(0, 6);
    }
  }
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${randomSuffix}`;
}
