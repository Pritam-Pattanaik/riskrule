export const SUPPORT_CATEGORIES = [
  'Broker Synchronization',
  'Billing & Subscriptions',
  'Order & Trade Import',
  'Risk Rules & Alerts',
  'Lunar AI & Flow',
  'Account & Login',
  'General Support',
] as const;

export const SUPPORT_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];
export type SupportPriority = (typeof SUPPORT_PRIORITIES)[number];

export interface SupportReceipt {
  id: string;
  ticketId: string | null;
  code: string | null;
  subject: string;
  category: SupportCategory;
  priority: SupportPriority;
  broker?: string;
  createdAt: string;
}

const MAX_RECEIPTS = 20;

function receiptStorageKey(userId?: string): string {
  return `riskrule:support-receipts:${userId || 'anon'}`;
}

export function loadSupportReceipts(userId?: string): SupportReceipt[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(receiptStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSupportReceipt(userId: string | undefined, receipt: SupportReceipt): SupportReceipt[] {
  const next = [receipt, ...loadSupportReceipts(userId)].slice(0, MAX_RECEIPTS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(receiptStorageKey(userId), JSON.stringify(next));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return next;
}

export function clearSupportReceipts(userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(receiptStorageKey(userId));
  } catch {
    // Ignore storage errors
  }
}
