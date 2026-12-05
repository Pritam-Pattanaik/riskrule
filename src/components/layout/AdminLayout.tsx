import React, { Suspense } from 'react';
import { Navigate, Outlet, useMatch } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import AdminSidebar from './AdminSidebar';
import Header from './Header';
import PageWrapper from './PageWrapper';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { PageLoadingFallback } from '../ui/PageLoadingFallback';
import { cn } from '../../lib/cn';

export default function AdminLayout() {
  const { profile, loading } = useAuthStore();
  const { desktopSidebarExpanded } = useUIStore();
  const organizationsRoute = useMatch('/app/admin/organizations/*');

  if (loading) {
    return <PageLoadingFallback />;
  }

  if (profile?.role !== 'SUPER_ADMIN' && profile?.role !== 'ADMIN') {
    return <Navigate to="/app" replace />;
  }
  if (profile.role === 'ADMIN' && !organizationsRoute) {
    return <Navigate to="/app/admin/organizations" replace />;
  }

  return (
    <div className="trading-desk h-dvh w-full overflow-hidden bg-canvas text-primary">
      <div className="relative h-full w-full flex">
        <AdminSidebar />
        
        <div 
          className={cn(
            "flex min-w-0 flex-1 flex-col overflow-hidden motion-safe:transition-[margin] motion-safe:duration-200",
            desktopSidebarExpanded ? "lg:ml-[240px]" : "lg:ml-[68px]"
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
