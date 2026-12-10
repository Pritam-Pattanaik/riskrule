import React, { Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import PageWrapper from './components/layout/PageWrapper';
import MarketingLayout from './components/layout/MarketingLayout';
import { RouteMetadata } from './components/layout/RouteMetadata';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AdminLayout from './components/layout/AdminLayout';
import OrgLayout from './components/layout/OrgLayout';
import { PageLoadingFallback } from './components/ui/PageLoadingFallback';
import { useUIStore } from './stores/uiStore';
import { useAutoSync } from './hooks/useAutoSync';
import { CommandPalette } from './components/ui/CommandPalette';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AsyncStateBoundary } from './components/ui/AsyncStateBoundary';
import { useMarketQuoteStore } from './stores/marketQuoteStore';
import { useSystemNotifications } from './hooks/useSystemNotifications';
import { cn } from './lib/cn';
import { SYSTEM_COLOR_QUERY } from './lib/workspaceAppearance';
import { useAuthStore } from './stores/authStore';
import { useNotificationStore } from './stores/notificationStore';
import { NotificationBanner, NotificationPanel } from './components/notifications';
import { CookieConsentProvider } from './components/cookies/CookieConsentProvider';
import { CookieConsent } from './components/cookies/CookieConsent';
import { CookieSettingsModal } from './components/cookies/CookieSettingsModal';
import { AnalyticsManager } from './components/cookies/AnalyticsManager';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : React.useLayoutEffect;

const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Trades = React.lazy(() => import('./pages/Trades'));
const Analytics = React.lazy(() => import('./pages/Analytics'));
const KnowledgeVault = React.lazy(() => import('./pages/KnowledgeVault'));
const Goals = React.lazy(() => import('./pages/Goals'));
const Journal = React.lazy(() => import('./pages/Journal'));
const Markets = React.lazy(() => import('./pages/Markets'));
const AICoach = React.lazy(() => import('./pages/AICoach'));
const Strategies = React.lazy(() => import('./pages/Strategies'));
const Settings = React.lazy(() => import('./pages/Settings'));
const Flow = React.lazy(() => import('./pages/Flow'));
const Affiliate = React.lazy(() => import('./pages/Affiliate'));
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
const About = React.lazy(() => import('./pages/marketing/About'));
const Pricing = React.lazy(() => import('./pages/marketing/Pricing'));
const Privacy = React.lazy(() => import('./pages/marketing/Privacy'));
const CookiePolicy = React.lazy(() => import('./pages/marketing/CookiePolicy'));
const Terms = React.lazy(() => import('./pages/marketing/Terms'));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard'));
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
const StudentOrgHub = React.lazy(() => import('./pages/org/StudentOrgHub'));
const SystemHealth = React.lazy(() => import('./pages/SystemHealth'));

function MainLayout() {
  useAutoSync();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const userId = useAuthStore(state => state.user?.id);
  const startNotifications = useNotificationStore(state => state.startSession);
  const desktopSidebarExpanded = useUIStore(state => state.desktopSidebarExpanded);
  const initSSE = useMarketQuoteStore(s => s.initSSE);

  // Initialize singleton SSE connection once per authenticated session (MKT-01 fix)
  useEffect(() => {
    initSSE();
    return () => useMarketQuoteStore.getState().cleanupSSE();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Initialize system (OS) notifications — registers callback on notification store
  useSystemNotifications();
  useEffect(() => userId ? startNotifications(userId) : undefined, [userId, startNotifications]);
  return (
    <div className="trading-desk h-dvh w-full overflow-hidden bg-canvas text-primary">
      <div className="relative h-full w-full flex">
        {/* Absolute Positioning for the Sidebar */}
        <Sidebar onSearch={() => setSearchOpen(true)} />
        <NotificationPanel />
        <NotificationBanner />
        <CommandPalette open={searchOpen} setOpen={setSearchOpen} />

        {/* Main Content Area */}
        <div 
          className={cn(
            "flex min-w-0 flex-1 flex-col overflow-hidden motion-safe:transition-[margin] motion-safe:duration-200",
            desktopSidebarExpanded ? "lg:ml-[240px]" : "lg:ml-[68px]"
          )}
        >
          {/* Navigation Header */}
          <Header onSearch={() => setSearchOpen(true)} showNotifications />

          {/* Scrollable Page Wrapper */}
          <PageWrapper>
            <ErrorBoundary>
              <AsyncStateBoundary>
                <Suspense fallback={<PageLoadingFallback />}>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />

                  <Route path="/trades" element={<Trades />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/vault" element={<KnowledgeVault />} />
                  <Route path="/goals" element={<Goals />} />
                  <Route path="/markets" element={<Markets />} />
                  <Route path="/journal" element={<Journal />} />
                  <Route path="/ai-coach" element={<AICoach />} />
                  <Route path="/strategies" element={<Strategies />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/flow" element={<Flow />} />
                  <Route path="/affiliate" element={<Affiliate />} />
                  <Route path="/institute" element={<StudentOrgHub />} />
                  <Route path="/system-health" element={<SystemHealth />} />
                  <Route path="/admin/*" element={<Navigate to="/app/admin" replace />} />
                  <Route path="*" element={<Navigate to="/app" replace />} />
                </Routes>
              </Suspense>
              </AsyncStateBoundary>
            </ErrorBoundary>
          </PageWrapper>
        </div>
      </div>
    </div>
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
    <CookieConsent />
    <CookieSettingsModal />
    <Toaster position="bottom-right" richColors expand={false} />
    </CookieConsentProvider>
  );
}
