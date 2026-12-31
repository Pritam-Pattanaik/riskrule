import { PLAN_CONFIG } from './razorpay';
import { commissionInRupees } from '../domain/affiliate';

export const PRO_MONTHLY_PRICE = Math.round(PLAN_CONFIG.PRO.monthly.amount / 100);
export const PRO_ANNUAL_PRICE = Math.round(PLAN_CONFIG.PRO.annual.amount / 100);
export const MONTHLY_REWARD_PER_PRO = commissionInRupees(PRO_MONTHLY_PRICE);
export function computeCommission(price = PRO_MONTHLY_PRICE, percent?: number) {
  return commissionInRupees(price, percent);
}
