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
  loading: boolean;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  requestSignupOtp: (email: string, fullName?: string, phoneNumber?: string) => Promise<{ error: string | null; resendCooldownSeconds?: number }>;
  signUp: (email: string, password: string, fullName: string, phoneNumber: string, referralCode?: string, emailOtp?: string) => Promise<{ error: string | null }>;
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
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ error: string | null }>;
  signOut: () => void;
  updateProfile: (updates: Partial<Profile>) => Promise<{ error: string | null }>;
  deleteAccount: () => Promise<{ error: string | null }>;
}

function clearClientAuthArtifacts(): void {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('lastActiveConversationId');
    localStorage.removeItem('riskrule-chatbot-messages-v2');
  } catch { /* ignore storage errors */ }
}

let activeInitializePromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  organization: null,
  // Resolve the HttpOnly cookie session in initialize so the first render matches the public HTML.
  loading: true,

  initialize: async () => {
    if (activeInitializePromise) {
      return activeInitializePromise;
    }
    const run = (async () => {
      try {
        const data = await api.get<{ user: Profile; organization?: OrgContext | null }>('/auth/me');
        const current = get();
        if (current.user?.id !== data.user.id || current.user?.role !== data.user.role ||
            current.organization?.id !== data.organization?.id || current.organization?.role !== data.organization?.role ||
            current.organization?.status !== data.organization?.status) {
          queryClient.clear();
        }
        try { localStorage.removeItem('token'); } catch { /* ignore */ }
        set({
          user: data.user,
          profile: data.user,
          organization: data.organization ?? null,
          loading: false,
        });
      } catch {
        queryClient.clear();
        try { localStorage.removeItem('token'); } catch { /* ignore */ }
        set({ user: null, profile: null, organization: null, loading: false });
      } finally {
        activeInitializePromise = null;
      }
    })();
    activeInitializePromise = run;
    return run;
  },

  signIn: async (email, password) => {
    try {
      const data = await api.post<{ user: Profile }>('/auth/login', { email, password });
      clearCsrfToken();
      queryClient.clear();
      try { localStorage.removeItem('token'); } catch { /* ignore */ }
      set({ user: data.user, profile: data.user, organization: null });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  requestSignupOtp: async (email, fullName, phoneNumber) => {
    try {
      const data = await api.post<{ sent: boolean; resendCooldownSeconds?: number }>('/auth/signup/send-otp', {
        email,
        fullName,
        ...(phoneNumber ? { phoneNumber } : {}),
      });
      return { error: null, resendCooldownSeconds: data.resendCooldownSeconds };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  signUp: async (email, password, fullName, phoneNumber, referralCode, emailOtp) => {
    try {
      const data = await api.post<{ user: Profile }>('/auth/signup', {
        email,
        password,
        fullName,
        phoneNumber,
        referralCode,
        ...(emailOtp ? { emailOtp } : {}),
      });
      clearCsrfToken();
      queryClient.clear();
      try { localStorage.removeItem('token'); } catch { /* ignore */ }
      set({ user: data.user, profile: data.user, organization: null });
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  orgSignIn: async (orgCode, identifier, password) => {
    try {
      const data = await api.post<{ user: Profile; organization: OrgContext }>('/auth/org/login', {
        orgCode,
        identifier,
        password,
      });
      clearCsrfToken();
      queryClient.clear();
      try { localStorage.removeItem('token'); } catch { /* ignore */ }
      set({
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
      const data = await api.post<{ user: Profile; organization: OrgContext }>('/auth/org/signup', payload);
      clearCsrfToken();
      queryClient.clear();
      try { localStorage.removeItem('token'); } catch { /* ignore */ }
      set({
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
      await api.post<{ mustChangePassword: boolean }>('/auth/force-change-password', {
        currentPassword,
        newPassword,
      });
      clearCsrfToken();
      set((state) => ({
        user: state.user ? { ...state.user, mustChangePassword: false } : null,
        profile: state.profile ? { ...state.profile, mustChangePassword: false } : null,
      }));
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  changePassword: async (currentPassword, newPassword) => {
    try {
      await api.post<{ success: boolean }>('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      clearCsrfToken();
      return { error: null };
    } catch (err: any) {
      return { error: err.message };
    }
  },

  signOut: () => {
    api.post('/auth/logout', {}).catch(() => {}).finally(clearCsrfToken);
    queryClient.clear();
    clearClientAuthArtifacts();
    set({ user: null, profile: null, organization: null });
  },

  deleteAccount: async () => {
    try {
      await api.delete('/auth/account');
      clearCsrfToken();
      queryClient.clear();
      clearClientAuthArtifacts();
      set({ user: null, profile: null, organization: null });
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

// Start session validation immediately on browser boot in parallel with React/route chunk loading.
if (typeof window !== 'undefined') {
  void useAuthStore.getState().initialize();
}
