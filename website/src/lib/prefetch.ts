import { queryClient } from './queryClient';
import { api } from './api';

const prefetchedRoutes = new Set<string>();
const preloadedChunks = new Set<string>();

function loadPageChunk(cleanPath: string): boolean {
  switch (cleanPath) {
    case '/':
      void import('../pages/marketing/Home');
      return true;
    case '/workspace':
      void import('../pages/marketing/WorkspacePage');
      return true;
    case '/features':
      void import('../pages/marketing/FeaturesPage');
      return true;
    case '/ai-coach':
      void import('../pages/marketing/AICoachPage');
      return true;
    case '/prop-traders':
      void import('../pages/marketing/PropTradersPage');
      return true;
    case '/pricing':
      void import('../pages/marketing/Pricing');
      return true;
    case '/faq':
      void import('../pages/marketing/FAQPage');
      return true;
    case '/blog':
      void import('../pages/marketing/BlogIndexPage');
      return true;
    case '/blog/what-is-a-trading-journal':
      void import('../pages/marketing/BlogPostPage');
      return true;
    case '/login':
    case '/signin':
      void import('../pages/auth/Login');
      return true;
    case '/signup':
    case '/register':
      void import('../pages/auth/Signup');
      return true;
    case '/org/login':
      void import('../pages/auth/OrgLogin');
      return true;
    case '/org/signup':
      void import('../pages/auth/OrgSignup');
      return true;
    case '/app':
    case '/app/':
      void import('../components/layout/MainLayout');
      void import('../pages/Dashboard');
      return true;
    case '/app/trades':
      void import('../components/layout/MainLayout');
      void import('../pages/Trades');
      return true;
    case '/app/journal':
      void import('../components/layout/MainLayout');
      void import('../pages/Journal');
      return true;
    case '/app/analytics':
      void import('../components/layout/MainLayout');
      void import('../pages/Analytics');
      return true;
    case '/app/ai-coach':
      void import('../components/layout/MainLayout');
      void import('../pages/AICoach');
      return true;
    case '/app/strategies':
      void import('../components/layout/MainLayout');
      void import('../pages/Strategies');
      return true;
    case '/app/markets':
      void import('../components/layout/MainLayout');
      void import('../pages/Markets');
      return true;
    case '/app/settings':
      void import('../components/layout/MainLayout');
      void import('../pages/Settings');
      return true;
    case '/app/flow':
      void import('../components/layout/MainLayout');
      void import('../pages/Flow');
      return true;
    case '/app/goals':
      void import('../components/layout/MainLayout');
      void import('../pages/Goals');
      return true;
    case '/app/vault':
      void import('../components/layout/MainLayout');
      void import('../pages/KnowledgeVault');
      return true;
    case '/app/affiliate':
      void import('../components/layout/MainLayout');
      void import('../pages/Affiliate');
      return true;
    case '/app/support':
      void import('../components/layout/MainLayout');
      void import('../pages/Support');
      return true;
    case '/app/institute':
      void import('../components/layout/MainLayout');
      void import('../pages/org/StudentOrgHub');
      return true;
    case '/app/org':
    case '/app/org/':
      void import('../components/layout/OrgLayout');
      void import('../pages/org/OrgOverview');
      return true;
    case '/app/org/students':
      void import('../components/layout/OrgLayout');
      void import('../pages/org/OrgStudents');
      return true;
    case '/app/org/batches':
      void import('../components/layout/OrgLayout');
      void import('../pages/org/OrgBatches');
      return true;
    case '/app/org/staff':
      void import('../components/layout/OrgLayout');
      void import('../pages/org/OrgStaff');
      return true;
    case '/app/org/vault':
      void import('../components/layout/OrgLayout');
      void import('../pages/org/OrgVault');
      return true;
    case '/app/org/analytics':
      void import('../components/layout/OrgLayout');
      void import('../pages/org/OrgAnalytics');
      return true;
    case '/app/org/billing':
      void import('../components/layout/OrgLayout');
      void import('../pages/org/OrgBilling');
      return true;
    case '/app/admin':
    case '/app/admin/':
      void import('../components/layout/AdminLayout');
      void import('../pages/admin/AdminOverview');
      return true;
    case '/app/admin/strategies':
      void import('../components/layout/AdminLayout');
      void import('../pages/admin/AdminStrategies');
      return true;
    case '/app/admin/organizations':
      void import('../components/layout/AdminLayout');
      void import('../pages/admin/AdminOrganizations');
      return true;
    default:
      if (cleanPath.startsWith('/blog/')) {
        void import('../pages/marketing/BlogPostPage');
        return true;
      }
      if (cleanPath.startsWith('/app/org')) {
        void import('../components/layout/OrgLayout');
        return true;
      }
      if (cleanPath.startsWith('/app/admin')) {
        void import('../components/layout/AdminLayout');
        return true;
      }
      if (cleanPath.startsWith('/app')) {
        void import('../components/layout/MainLayout');
        return true;
      }
      return false;
  }
}

/**
 * Preloads the matching layout and page bundle chunk without initiating API calls.
 * Safe to invoke during app bootstrap in parallel with /api/auth/me.
 */
export function preloadRouteChunks(path: string): void {
  const cleanPath = (path.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/');
  if (preloadedChunks.has(cleanPath)) return;
  preloadedChunks.add(cleanPath);
  try {
    loadPageChunk(cleanPath);
  } catch {
    // Ignore chunk preloading failures silently
  }
}

/**
 * Executes intent-driven pointer hover prefetching (onMouseEnter).
 * Simultaneously preloads the Vite code-split bundle chunk and TanStack Query API ledgers
 * into local memory to guarantee 0ms instant route switching.
 */
export function prefetchRoute(path: string) {
  const cleanPath = (path.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/');
  preloadRouteChunks(cleanPath);
  if (prefetchedRoutes.has(cleanPath)) return;
  prefetchedRoutes.add(cleanPath);

  try {
    switch (cleanPath) {
      case '/app/trades': {
        queryClient.prefetchQuery({
          queryKey: ['trades-ledger'],
          queryFn: () => api.get('/trades').catch(() => null),
        });
        break;
      }
      case '/app/journal': {
        queryClient.prefetchQuery({
          queryKey: ['journal-entries'],
          queryFn: () => api.get('/journal').catch(() => null),
        });
        break;
      }
      case '/app/analytics': {
        queryClient.prefetchQuery({
          queryKey: ['expectancy-analytics'],
          queryFn: () => api.get('/analytics/risk').catch(() => null),
        });
        break;
      }
      case '/app/strategies': {
        queryClient.prefetchQuery({
          queryKey: ['strategies-list'],
          queryFn: () => api.get('/strategies').catch(() => null),
        });
        break;
      }
      case '/app/markets': {
        queryClient.prefetchQuery({
          queryKey: ['markets-news'],
          queryFn: () => api.get('/news-engine/feed').catch(() => null),
        });
        break;
      }
      default:
        break;
    }
  } catch (error) {
    console.debug('Prefetch optimization gracefully fallback:', error);
  }
}
