import { LRUCache } from 'lru-cache';
import { cache } from './redis';

/**
 * Bounded per-domain in-memory LRU caches designed for zero-cost speedups
 * without extra paid infrastructure. Every mutable domain exposes explicit
 * write-invalidation helpers so reads stay fresh after mutations.
 */
export const userAuthCache = new LRUCache<string, any>({
  max: 2_000,
  ttl: 5_000, // Burst-window cache for parallel page-load API calls
});

export const orgMembershipCache = new LRUCache<string, any>({
  max: 1_500,
  ttl: 5_000,
});

export const dashboardTradesCache = new LRUCache<string, any>({
  max: 1_500,
  ttl: 60_000,
});

export const tradingRulesCache = new LRUCache<string, any>({
  max: 1_500,
  ttl: 120_000,
});

export const strategiesCache = new LRUCache<string, any>({
  max: 1_500,
  ttl: 60_000,
});

export const platformRulesCache = new LRUCache<string, any>({
  max: 8,
  ttl: 15 * 60_000,
});

export const orgLiteCache = new LRUCache<string, any>({
  max: 500,
  ttl: 30_000,
});

export const marketHolidaysCache = new LRUCache<string, any>({
  max: 16,
  ttl: 6 * 60 * 60_000,
});

function deleteKeysMatching<T extends object>(
  store: LRUCache<string, T>,
  predicate: (key: string) => boolean,
): void {
  for (const key of store.keys()) {
    if (predicate(key)) {
      store.delete(key);
    }
  }
}

export function orgScopeKey(orgId?: string | null): string {
  return orgId || 'personal';
}

export function invalidateUserAuthCache(userId: string): void {
  userAuthCache.delete(userId);
  deleteKeysMatching(userAuthCache, (key) => key.startsWith(`${userId}:`) || key.includes(`:${userId}:`));
  deleteKeysMatching(orgMembershipCache, (key) => key.endsWith(`:${userId}`));
}

export function invalidateUserTradingData(userId: string, orgId?: string | null): void {
  const scope = orgScopeKey(orgId);
  deleteKeysMatching(dashboardTradesCache, (key) => key.startsWith(`${scope}:${userId}:`));
  strategiesCache.delete(userId);
  void cache.delByPrefix(`analytics:${scope}:${userId}:`);

  if (orgId) {
    deleteKeysMatching(orgLiteCache, (key) => key.startsWith(`${orgId}:`));
  }
}

export function invalidateAllStrategiesCache(): void {
  strategiesCache.clear();
  void cache.delByPrefix('analytics:');
}

export function invalidateTradingRulesCache(userId: string, orgId?: string | null): void {
  const scope = orgScopeKey(orgId);
  tradingRulesCache.delete(`${scope}:${userId}`);
}

export function invalidatePlatformRulesCache(): void {
  platformRulesCache.clear();
}

export function invalidateOrgDataCache(orgId: string): void {
  deleteKeysMatching(userAuthCache, (key) => key.startsWith(`me:${orgId}:`));
  deleteKeysMatching(orgLiteCache, (key) => key.startsWith(`${orgId}:`));
  deleteKeysMatching(orgMembershipCache, (key) => key.startsWith(`${orgId}:`));
  deleteKeysMatching(tradingRulesCache, (key) => key.startsWith(`${orgId}:`));
  deleteKeysMatching(dashboardTradesCache, (key) => key.startsWith(`${orgId}:`));
  void cache.delByPrefix(`analytics:${orgId}:`);
}

export function clearAllRuntimeCaches(): void {
  userAuthCache.clear();
  orgMembershipCache.clear();
  dashboardTradesCache.clear();
  tradingRulesCache.clear();
  strategiesCache.clear();
  platformRulesCache.clear();
  orgLiteCache.clear();
  marketHolidaysCache.clear();
}
