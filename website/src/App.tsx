import React, { Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import MarketingLayout from './components/layout/MarketingLayout';
import { RouteMetadata } from './components/layout/RouteMetadata';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { PageLoadingFallback } from './components/ui/PageLoadingFallback';
import { useUIStore } from './stores/uiStore';
import { SYSTEM_COLOR_QUERY } from './lib/workspaceAppearance';
import { useAuthStore } from './stores/authStore';
import { preloadRouteChunks } from './lib/prefetch';
import { CookieConsentProvider } from './components/cookies/CookieConsentProvider';
import { useCookieConsent } from './components/cookies/cookieConsentContext';
import { AnalyticsManager } from './components/cookies/AnalyticsManager';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : React.useLayoutEffect;

// Preload active route chunks right at boot in parallel with /api/auth/me and initial hydration.
if (typeof window !== 'undefined') {
  preloadRouteChunks(window.location.pathname);
}

const MainLayout = React.lazy(() => import('./components/layout/MainLayout'));
const AdminLayout = React.lazy(() => import('./components/layout/AdminLayout'));
const OrgLayout = React.lazy(() => import('./components/layout/OrgLayout'));
const CookieConsent = React.lazy(() =>
  import('./components/cookies/CookieConsent').then((m) => ({ default: m.CookieConsent })),
);
const CookieSettingsModal = React.lazy(() =>
  import('./components/cookies/CookieSettingsModal').then((m) => ({ default: m.CookieSettingsModal })),
);

const ReferralRedirect = React.lazy(() => import('./pages/ReferralRedirect'));
const Login = React.lazy(() => import('./pages/auth/Login'));
const Signup = React.lazy(() => import('./pages/auth/Signup'));
const OrgLogin = React.lazy(() => import('./pages/auth/OrgLogin'));
const OrgSignup = React.lazy(() => import('./pages/auth/OrgSignup'));
const ForcePasswordChange = React.lazy(() => import('./pages/auth/ForcePasswordChange'));
const ForgotPassword = React.lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = React.lazy(() => import('./pages/auth/ResetPassword'));
const Home = React.lazy(() => import('./pages/marketing/Home'));
const WorkspacePage = React.lazy(() => import('./pages/marketing/WorkspacePage'));
const FeaturesPage = React.lazy(() => import('./pages/marketing/FeaturesPage'));
const AICoachMarketing = React.lazy(() => import('./pages/marketing/AICoachPage'));
const PropTradersPage = React.lazy(() => import('./pages/marketing/PropTradersPage'));
const FAQPage = React.lazy(() => import('./pages/marketing/FAQPage'));
const ChangelogPage = React.lazy(() => import('./pages/marketing/ChangelogPage'));
const BlogIndexPage = React.lazy(() => import('./pages/marketing/BlogIndexPage'));
const BlogPostPage = React.lazy(() => import('./pages/marketing/BlogPostPage'));
const About = React.lazy(() => import('./pages/marketing/About'));
const Pricing = React.lazy(() => import('./pages/marketing/Pricing'));
const Privacy = React.lazy(() => import('./pages/marketing/Privacy'));
const CookiePolicy = React.lazy(() => import('./pages/marketing/CookiePolicy'));
const Terms = React.lazy(() => import('./pages/marketing/Terms'));
const AdminOverview = React.lazy(() => import('./pages/admin/AdminOverview'));
const AdminUsers = React.lazy(() => import('./pages/admin/AdminUsers'));
const AdminUserDetail = React.lazy(() => import('./pages/admin/AdminUserDetail'));
const AdminTrades = React.lazy(() => import('./pages/admin/AdminTrades'));
const AdminStrategies = React.lazy(() => import('./pages/admin/AdminStrategies'));
const AdminTradingRules = React.lazy(() => import('./pages/admin/AdminTradingRules'));
const AdminBrokers = React.lazy(() => import('./pages/admin/AdminBrokers'));
const AdminAIMonitor = React.lazy(() => import('./pages/admin/AdminAIMonitor'));
const AdminAuditLogs = React.lazy(() => import('./pages/admin/AdminAuditLogs'));
const AdminSystemSettings = React.lazy(() => import('./pages/admin/AdminSystemSettings'));
const AdminAffiliates = React.lazy(() => import('./pages/admin/AdminAffiliates'));
const AdminOrganizations = React.lazy(() => import('./pages/admin/AdminOrganizations'));
const AdminOrgDetail = React.lazy(() => import('./pages/admin/AdminOrgDetail'));
const OrgOverview = React.lazy(() => import('./pages/org/OrgOverview'));
const OrgStudents = React.lazy(() => import('./pages/org/OrgStudents'));
const OrgStudentDetail = React.lazy(() => import('./pages/org/OrgStudentDetail'));
const OrgBatches = React.lazy(() => import('./pages/org/OrgBatches'));
const OrgStaff = React.lazy(() => import('./pages/org/OrgStaff'));
const OrgVault = React.lazy(() => import('./pages/org/OrgVault'));
const OrgAnalytics = React.lazy(() => import('./pages/org/OrgAnalytics'));
const OrgBilling = React.lazy(() => import('./pages/org/OrgBilling'));

function LazyCookieOverlay() {
  const { bannerVisible, settingsOpen } = useCookieConsent();
  if (!bannerVisible && !settingsOpen) return null;
  return (
    <Suspense fallback={null}>
      {bannerVisible && <CookieConsent />}
      {settingsOpen && <CookieSettingsModal />}
    </Suspense>
  );
}

function SessionBootstrap() {
  const initialize = useAuthStore(state => state.initialize);
  useEffect(() => { void initialize(); }, [initialize]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  useBrowserLayoutEffect(() => {
    useUIStore.getState().syncThemePath(pathname);
  }, [pathname]);
  useEffect(() => {
    const query = window.matchMedia?.(SYSTEM_COLOR_QUERY);
    if (!query) return;
    const sync = () => useUIStore.getState().syncSystemTheme(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Ctrl+Shift+D — navigate to developer diagnostics page
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'D') {
        e.preventDefault();
        window.location.href = '/app/system-health';
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <CookieConsentProvider>
    <RouteMetadata />
    <AnalyticsManager />
    <Suspense fallback={<PageLoadingFallback />}>
      <SessionBootstrap />
      <Routes>
        {/* Public SaaS Pages */}
        <Route element={<MarketingLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/ai-coach" element={<AICoachMarketing />} />
          <Route path="/prop-traders" element={<PropTradersPage />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/faq" element={<FAQPage />} />
          <Route path="/blog" element={<BlogIndexPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/changelog" element={<ChangelogPage />} />
          <Route path="/about" element={<About />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/cookie-policy" element={<CookiePolicy />} />
          <Route path="/terms" element={<Terms />} />
        </Route>

        {/* Auth Pages (Standalone Layout) */}
        <Route path="/login" element={<Login />} />
        <Route path="/signin" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/register" element={<Signup />} />
        <Route path="/org/login" element={<OrgLogin />} />
        <Route path="/org/signup" element={<OrgSignup />} />
        <Route path="/force-password" element={<ForcePasswordChange />} />
        <Route path="/org/force-password" element={<ForcePasswordChange />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Referral Direct Links (e.g. /r/CODE) */}
        <Route path="/r/:code" element={<ReferralRedirect />} />

        {/* Public or convenience redirect for affiliate */}
        <Route path="/affiliate" element={<Navigate to="/app/affiliate" replace />} />

        {/* Protected Dashboard App */}
        <Route path="/app/*" element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        } />
        
        {/* Organization & Teacher Dashboard App */}
        <Route path="/app/org" element={
          <ProtectedRoute>
            <OrgLayout />
          </ProtectedRoute>
        }>
          <Route index element={<OrgOverview />} />
          <Route path="students" element={<OrgStudents />} />
          <Route path="students/:studentId" element={<OrgStudentDetail />} />
          <Route path="batches" element={<OrgBatches />} />
          <Route path="staff" element={<OrgStaff />} />
          <Route path="vault" element={<OrgVault />} />
          <Route path="analytics" element={<OrgAnalytics />} />
          <Route path="billing" element={<OrgBilling />} />
          <Route path="*" element={<Navigate to="/app/org" replace />} />
        </Route>

        {/* Admin App */}
        <Route path="/app/admin" element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }>
          <Route index element={<AdminOverview />} />
          <Route path="organizations" element={<AdminOrganizations />} />
          <Route path="organizations/:id" element={<AdminOrgDetail />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="users/:id" element={<AdminUserDetail />} />
          <Route path="trades" element={<AdminTrades />} />
          <Route path="strategies" element={<AdminStrategies />} />
          <Route path="rules" element={<AdminTradingRules />} />
          <Route path="brokers" element={<AdminBrokers />} />
          <Route path="affiliates" element={<AdminAffiliates />} />
          <Route path="affiliate" element={<AdminAffiliates />} />
          <Route path="ai" element={<AdminAIMonitor />} />
          <Route path="audit" element={<AdminAuditLogs />} />
          <Route path="settings" element={<AdminSystemSettings />} />
          <Route path="*" element={<Navigate to="/app/admin" replace />} />
        </Route>

        {/* Global Catch-all fallback to prevent blank/black screen on unmatched routes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
    <LazyCookieOverlay />
    <Toaster position="bottom-right" richColors expand={false} />
    </CookieConsentProvider>
  );
}
