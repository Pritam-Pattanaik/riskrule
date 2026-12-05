import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { Loader2 } from 'lucide-react';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, user, organization, loading } = useAuthStore();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-transparent text-secondary">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!session) {
    const institute = /^\/(?:app\/org|org)(?:\/|$)/.test(location.pathname);
    return <Navigate to={institute ? '/org/login' : '/login'} state={{ from: location }} replace />;
  }

  if (user?.mustChangePassword && location.pathname !== '/org/force-password') {
    return <Navigate to="/org/force-password" replace />;
  }
  if (organization?.status === 'EXPIRED' && location.pathname !== '/app/org/billing') {
    return <Navigate to="/app/org/billing" replace />;
  }

  return <>{children}</>;
}
