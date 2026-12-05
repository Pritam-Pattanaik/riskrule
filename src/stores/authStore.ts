import { create } from 'zustand';
import { api, clearCsrfToken } from '../lib/api';
import { queryClient } from '../lib/queryClient';

export type OrgRole = 'ORG_OWNER' | 'ORG_ADMIN' | 'TEACHER' | 'STAFF' | 'STUDENT';

export interface OrgContext {
  id: string;
  name: string;
  orgCode: string;
  status: 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | string;
  planType: string;
  seatLimit: number;
  staffLimit: number;
  role: OrgRole;
  orgLoginId: string;
  assignedBatchIds: string[];
}

interface Profile {
  id: string;
  email: string | null;
  fullName: string | null;
  phoneNumber?: string | null;
  avatarUrl: string | null;
  timezone: string | null;
  role: 'USER' | 'SUB_ADMIN' | 'ADMIN' | 'SUPER_ADMIN';
  referralCode?: string | null;
  plan?: string;
  mustChangePassword?: boolean;
}

interface AuthState {
  user: Profile | null;
  profile: Profile | null; // backwards compatibility alias
  organization: OrgContext | null;
  session: { token: string } | null;
  token: string | null;
  loading: boolean;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string, phoneNumber: string, referralCode?: string) => Promise<{ error: string | null }>;
  orgSignIn: (orgCode: string, identifier: string, password: string) => Promise<{ error: string | null }>;
  orgSignUp: (payload: {
    organizationName: string;
    orgCode: string;
    ownerName: string;
    email: string;
    phoneNumber: string;
    password: string;
  }) => Promise<{ error: string | null }>;
  forceChangePassword: (currentPassword: string, newPassword: string) => Promise<{ error: string | null }>;
  signOut: () => void;
  updateProfile: (updates: Partial<Profile>) => Promise<{ error: string | null }>;
  deleteAccount: () => Promise<{ error: string | null }>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  organization: null,
  // Resolve the existing session in initialize so the first render matches the public HTML.
  session: null,
  token: null,
  loading: true,

  initialize: async () => {
    try {
      const data = await api.get<{ token?: string; user: Profile; organization?: OrgContext | null }>('/auth/me');
      const current = get();
      if (current.user?.id !== data.user.id || current.user?.role !== data.user.role ||
          current.organization?.id !== data.organization?.id || current.organization?.role !== data.organization?.role ||
          current.organization?.status !== data.organization?.status) {
        queryClient.clear();
      }
      const validToken = data.token || localStorage.getItem('token') || '';
      if (validToken && validToken !== 'cookie') {
        localStorage.setItem('token', validToken);
      }
      set({
        user: data.user,
        profile: data.user,
        organization: data.organization ?? null,
        session: validToken ? { token: validToken } : null,
        token: validToken || null,
        loading: false,
      });
    } catch (err) {
      queryClient.clear();
      localStorage.removeItem('token');
      set({ token: null, session: null, user: null, profile: null, organization: null, loading: false });
    }
  },

  signIn: async (email, password) => {
    try {
      const data = await api.post<{ token: string; user: Profile }>('/auth/login', { email, password });
      // Store token in localStorage for backward compat with any code still reading it
      clearCsrfToken();
      queryClient.clear();
      localStorage.setItem('token', data.token);
      set({ token: data.token, session: { token: data.token }, user: data.user, profile: data.user, organization: null });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  signUp: async (email, password, fullName, phoneNumber, referralCode) => {
    try {
      const data = await api.post<{ token: string; user: Profile }>('/auth/signup', { email, password, fullName, phoneNumber, referralCode });
      clearCsrfToken();
      queryClient.clear();
      localStorage.setItem('token', data.token);
      set({ token: data.token, session: { token: data.token }, user: data.user, profile: data.user, organization: null });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  orgSignIn: async (orgCode, identifier, password) => {
    try {
      const data = await api.post<{ token: string; user: Profile; organization: OrgContext }>('/auth/org/login', {
        orgCode,
        identifier,
        password,
      });
      clearCsrfToken();
      queryClient.clear();
      localStorage.setItem('token', data.token);
      set({
        token: data.token,
        session: { token: data.token },
        user: data.user,
        profile: data.user,
        organization: data.organization,
      });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  orgSignUp: async (payload) => {
    try {
      const data = await api.post<{ token: string; user: Profile; organization: OrgContext }>('/auth/org/signup', payload);
      clearCsrfToken();
      queryClient.clear();
      localStorage.setItem('token', data.token);
      set({
        token: data.token,
        session: { token: data.token },
        user: data.user,
        profile: data.user,
        organization: data.organization,
      });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  forceChangePassword: async (currentPassword, newPassword) => {
    try {
      const data = await api.post<{ token: string; mustChangePassword: boolean }>('/auth/force-change-password', {
        currentPassword,
        newPassword,
      });
      clearCsrfToken();
      localStorage.setItem('token', data.token);
      set((state) => ({
        token: data.token,
        session: { token: data.token },
        user: state.user ? { ...state.user, mustChangePassword: false } : null,
        profile: state.profile ? { ...state.profile, mustChangePassword: false } : null,
      }));
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  signOut: () => {
    // Call server to clear the HttpOnly cookie
    api.post('/auth/logout', {}).catch(() => {}).finally(clearCsrfToken);
    queryClient.clear();
    localStorage.removeItem('token');
    set({ token: null, session: null, user: null, profile: null, organization: null });
  },

  deleteAccount: async () => {
    try {
      await api.delete('/auth/account');
      clearCsrfToken();
      queryClient.clear();
      localStorage.removeItem('token');
      set({ token: null, session: null, user: null, profile: null, organization: null });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  updateProfile: async (updates) => {
    try {
      const data = await api.patch<{ user: Profile }>('/auth/profile', updates);
      set({ user: data.user, profile: data.user });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },
}));
