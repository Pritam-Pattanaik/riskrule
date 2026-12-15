import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import PageWrapper from './PageWrapper';
import { PageLoadingFallback } from '../ui/PageLoadingFallback';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { AsyncStateBoundary } from '../ui/AsyncStateBoundary';
import { NotificationBanner } from '../notifications';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { useMarketQuoteStore } from '../../stores/marketQuoteStore';
import { useAutoSync } from '../../hooks/useAutoSync';
import { useSystemNotifications } from '../../hooks/useSystemNotifications';
import { cn } from '../../lib/cn';

const CommandPalette = lazy(() =>
  import('../ui/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);
const NotificationPanel = lazy(() =>
  import('../notifications/NotificationPanel').then((m) => ({ default: m.NotificationPanel })),
);

const Dashboard = lazy(() => import('../../pages/Dashboard'));
const Trades = lazy(() => import('../../pages/Trades'));
const Analytics = lazy(() => import('../../pages/Analytics'));
const KnowledgeVault = lazy(() => import('../../pages/KnowledgeVault'));
const Goals = lazy(() => import('../../pages/Goals'));
const Journal = lazy(() => import('../../pages/Journal'));
const Markets = lazy(() => import('../../pages/Markets'));
const AICoach = lazy(() => import('../../pages/AICoach'));
const Strategies = lazy(() => import('../../pages/Strategies'));
const Settings = lazy(() => import('../../pages/Settings'));
const Flow = lazy(() => import('../../pages/Flow'));
const Affiliate = lazy(() => import('../../pages/Affiliate'));
const Support = lazy(() => import('../../pages/Support'));
const StudentOrgHub = lazy(() => import('../../pages/org/StudentOrgHub'));
const SystemHealth = lazy(() => import('../../pages/SystemHealth'));

export default function MainLayout() {
  useAutoSync();
  const [searchOpen, setSearchOpen] = useState(false);
  const userId = useAuthStore((state) => state.user?.id);
  const startNotifications = useNotificationStore((state) => state.startSession);
  const notificationPanelOpen = useNotificationStore((state) => state.isPanelOpen);
  const desktopSidebarExpanded = useUIStore((state) => state.desktopSidebarExpanded);
  const initSSE = useMarketQuoteStore((s) => s.initSSE);

  // Initialize singleton SSE connection once per authenticated session (MKT-01 fix)
  useEffect(() => {
    initSSE();
    return () => useMarketQuoteStore.getState().cleanupSSE();
  }, [initSSE]);

  // Global Cmd/Ctrl+K shortcut to mount and toggle the lazy CommandPalette on demand.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  // Initialize system (OS) notifications — registers callback on notification store
  useSystemNotifications();
  useEffect(() => (userId ? startNotifications(userId) : undefined), [userId, startNotifications]);

  return (
    <div className="trading-desk h-dvh w-full overflow-hidden bg-canvas text-primary">
      <div className="relative h-full w-full flex">
        <Sidebar onSearch={() => setSearchOpen(true)} />
        {notificationPanelOpen && (
          <Suspense fallback={null}>
            <NotificationPanel />
          </Suspense>
        )}
        <NotificationBanner />
        {searchOpen && (
          <Suspense fallback={null}>
            <CommandPalette open={searchOpen} setOpen={setSearchOpen} />
          </Suspense>
        )}

        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col overflow-hidden motion-safe:transition-[margin] motion-safe:duration-200',
            desktopSidebarExpanded ? 'lg:ml-[240px]' : 'lg:ml-[68px]',
          )}
        >
          <Header onSearch={() => setSearchOpen(true)} showNotifications />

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
                    <Route path="/support" element={<Support />} />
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

