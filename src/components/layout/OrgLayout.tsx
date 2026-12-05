import { Suspense } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import OrgSidebar from './OrgSidebar';
import Header from './Header';
import PageWrapper from './PageWrapper';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { PageLoadingFallback } from '../ui/PageLoadingFallback';
import { cn } from '../../lib/cn';

export default function OrgLayout() {
  const { user, organization, loading } = useAuthStore();
  const { desktopSidebarExpanded } = useUIStore();

  if (loading) {
    return <PageLoadingFallback />;
  }

  if (!user) {
    return <Navigate to="/org/login" replace />;
  }

  if (user.mustChangePassword) {
    return <Navigate to="/org/force-password" replace />;
  }

  if (!organization || organization.role === 'STUDENT') {
    return <Navigate to="/app" replace />;
  }

  return (
    <div className="trading-desk h-dvh w-full overflow-hidden bg-canvas text-primary">
      <div className="relative h-full w-full flex">
        <OrgSidebar />

        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col overflow-hidden motion-safe:transition-[margin] motion-safe:duration-200',
            desktopSidebarExpanded ? 'lg:ml-[240px]' : 'lg:ml-[68px]',
          )}
        >
          <Header />

          <PageWrapper>
            <ErrorBoundary>
              <Suspense fallback={<PageLoadingFallback />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </PageWrapper>
        </div>
      </div>
    </div>
  );
}
