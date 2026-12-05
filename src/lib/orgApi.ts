import { api } from './api';

interface AdminOrganization {
  id: string;
  name: string;
  orgCode: string;
  owner: { fullName: string | null; email: string | null } | null;
  planType: string;
  status: string;
  activeStudents: number;
  seatLimit: number;
  activeStaff: number;
  staffLimit: number;
  storageUsedBytes: string;
  storageLimitBytes: string;
  totalRevenueInr: number;
}

export interface MentorReview {
  id: string;
  grade: string | null;
  feedback: string;
  confirmedMistakes: string[];
  teacher: { fullName: string | null };
}

export interface DailyCompliance {
  steps: {
    preMarketPlan: boolean;
    brokerSynced: boolean;
    rulesAdhered: 'PASS' | 'WARNING' | 'BREACH' | 'NO_TRADES';
    evidenceAttached: boolean;
    postMarketDebrief: boolean;
  };
  completedCount: number;
  compliancePercent: number;
}

export interface RedFlagStudent {
  studentUserId: string;
  orgLoginId: string;
  fullName: string | null;
  batchNames: string[];
  ruleBreachesToday: number;
  criticalCoachPatterns: number;
  daysSinceLastSyncOrTrade: number;
  avgDisciplineScore: number | null;
  flags: string[];
  priorityScore: number;
}

export interface OrgOverviewResponse {
  organization: {
    id: string;
    name: string;
    orgCode: string;
    status: string;
    planType: string;
    seatLimit: number;
    staffLimit: number;
    storageLimitBytes: string;
    storageUsedBytes: string;
    aiCreditsLimit: number;
    aiCreditsUsed: number;
    staffHidePnl: boolean;
    leaderboardEnabled: boolean;
  } | null;
  kpis: {
    activeStudents: number;
    seatLimit: number;
    activeStaff: number;
    staffLimit: number;
    activeBatches: number;
    activeTradersToday: number;
    breachesToday: number;
    avgDisciplineScore: number | null;
  };
  redFlagRadar: RedFlagStudent[];
}

export interface OrgStudentSummary {
  memberId: string;
  userId: string;
  orgLoginId: string;
  fullName: string | null;
  email: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'ALUMNI';
  mustChangePassword: boolean;
  joinedAt: string;
  batches: Array<{ id: string; name: string }>;
  brokers: Array<{
    id: string;
    broker: string;
    clientId: string | null;
    isActive: boolean;
    lastSyncedAt: string | null;
    hasApiKey: boolean;
  }>;
  todayCompliance: DailyCompliance;
  tradesTodayCount: number;
}

export interface ProvisionedCredential {
  userId: string;
  memberId: string;
  orgLoginId: string;
  fullName: string;
  role: string;
  email: string | null;
  tempPassword: string;
}

export interface OrgVaultAsset {
  id: string;
  category: 'PLAYBOOK' | 'REPORT' | 'SCREENSHOT' | 'BRANDING' | 'ARCHIVE';
  title: string;
  mimeType: string;
  sizeBytes: number;
  batchId: string | null;
  uploadedById: string;
  createdAt: string;
}

export const orgApi = {
  getOverview: (signal?: AbortSignal) => api.get<OrgOverviewResponse>('/org/overview', signal),

  getStudents: (batchId?: string) =>
    api.get<{ students: OrgStudentSummary[] }>(`/org/students${batchId ? `?batchId=${encodeURIComponent(batchId)}` : ''}`),

  createStudent: (payload: {
    fullName: string;
    orgLoginId: string;
    email?: string | null;
    phoneNumber?: string | null;
    password?: string;
    batchIds?: string[];
  }) => api.post<{ credential: ProvisionedCredential }>('/org/students', payload),

  bulkCreateStudents: (payload: {
    batchId?: string | null;
    students: Array<{ fullName: string; orgLoginId: string; email?: string | null; phoneNumber?: string | null }>;
  }) => api.post<{ count: number; credentials: ProvisionedCredential[] }>('/org/students/bulk', payload),

  getStudentDetail: (studentId: string, signal?: AbortSignal) => api.get<any>(`/org/students/${studentId}`, signal),

  updateMemberStatus: (memberId: string, status: 'ACTIVE' | 'SUSPENDED' | 'ALUMNI') =>
    api.patch<{ member: any }>(`/org/members/${memberId}/status`, { status }),

  resetMemberPassword: (memberId: string, newPassword?: string) =>
    api.post<{ memberId: string; orgLoginId: string; tempPassword: string }>(
      `/org/members/${memberId}/reset-password`,
      newPassword ? { newPassword } : {},
    ),

  getStaff: () => api.get<{ staff: any[] }>('/org/staff'),

  createStaff: (payload: {
    role: 'ORG_ADMIN' | 'TEACHER' | 'STAFF';
    fullName: string;
    orgLoginId: string;
    email: string;
    password?: string;
    batchIds?: string[];
  }) => api.post<{ credential: ProvisionedCredential }>('/org/staff', payload),

  getBatches: () => api.get<{ batches: any[] }>('/org/batches'),

  createBatch: (payload: { name: string; description?: string }) =>
    api.post<{ batch: any }>('/org/batches', payload),

  updateBatchRules: (batchId: string, payload: any) =>
    api.put<{ ruleTemplate: any }>(`/org/batches/${batchId}/rules`, payload),

  assignBatchMembers: (batchId: string, payload: { studentMemberIds?: string[]; teacherMemberIds?: string[] }) =>
    api.post<{ success: boolean }>(`/org/batches/${batchId}/assign`, payload),

  replaceMemberBatches: (memberId: string, batchIds: string[]) =>
    api.put<{ batchIds: string[] }>(`/org/members/${encodeURIComponent(memberId)}/batches`, { batchIds }),

  getAnalytics: () => api.get<any>('/org/analytics'),

  updateSettings: (payload: { name?: string; staffHidePnl?: boolean; leaderboardEnabled?: boolean }) =>
    api.patch<{ organization: any }>('/org/settings', payload),

  getAuditLogs: () => api.get<{ logs: any[] }>('/org/audit-logs'),

  createMentorReview: (payload: {
    tradeId: string;
    grade?: 'A' | 'B' | 'C' | 'D' | 'F' | null;
    feedback: string;
    confirmedMistakes?: string[];
  }) => api.post<{ review: MentorReview; notified: boolean }>('/mentor-reviews', payload),

  getTradeMentorReviews: (tradeId: string, signal?: AbortSignal) => api.get<{
    trade: { id: string; symbol: string; date: string };
    reviews: MentorReview[];
  }>(`/mentor-reviews/trade/${encodeURIComponent(tradeId)}`, signal),

  // Cloudflare R2 Presigned Direct Upload / Download
  listVaultAssets: (category?: string, batchId?: string, signal?: AbortSignal) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (batchId) params.set('batchId', batchId);
    const qs = params.toString();
    return api.get<{ assets: OrgVaultAsset[] }>(`/org/vault/assets${qs ? `?${qs}` : ''}`, signal);
  },

  getVaultAssetUrl: (assetId: string) =>
    api.get<{ assetId: string; downloadUrl: string; expiresInSeconds: number }>(`/org/vault/${assetId}/url`),

  deleteVaultAsset: (assetId: string) => api.delete<{ success: boolean }>(`/org/vault/${assetId}`),

  async uploadToVault(params: {
    file: File;
    category: 'PLAYBOOK' | 'REPORT' | 'SCREENSHOT' | 'BRANDING' | 'ARCHIVE';
    title: string;
    batchId?: string | null;
  }): Promise<OrgVaultAsset> {
    const ticket = await api.post<{ assetId: string; uploadUrl: string; uploadHeaders: Record<string, string> }>('/org/vault/upload-url', {
      category: params.category,
      title: params.title,
      fileName: params.file.name,
      mimeType: params.file.type || 'application/octet-stream',
      sizeBytes: params.file.size,
      batchId: params.batchId ?? null,
    });

    const putRes = await fetch(ticket.uploadUrl, {
      method: 'PUT',
      headers: ticket.uploadHeaders ?? { 'Content-Type': params.file.type || 'application/octet-stream' },
      body: params.file,
    });

    if (!putRes.ok) {
      throw new Error(`Cloudflare R2 upload failed (${putRes.status})`);
    }

    const confirmed = await api.post<{ asset: OrgVaultAsset }>('/org/vault/confirm', {
      assetId: ticket.assetId,
    });
    return confirmed.asset;
  },

  // Billing
  getOrgPlans: () => api.get<{ plans: Record<string, any>; currency: string }>('/payment/org/plans'),
  getOrgBillingStatus: () => api.get<any>('/payment/org/status'),
  createOrgOrder: (payload: { planType: string; billingCycle: 'monthly' | 'annual'; seatCount: number }) =>
    api.post<any>('/payment/org/create-order', payload),
  addOrgSeats: (additionalSeats: number) => api.post<any>('/payment/org/add-seats', { additionalSeats }),
  verifyOrgPayment: (payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
    api.post<{ activated: boolean; requiresReview: boolean }>('/payment/org/verify', payload),

  // Super Admin Org Control Plane
  adminGetOrganizations: (filters: { page: number; q: string }, signal?: AbortSignal) => {
    const search = new URLSearchParams({ page: String(filters.page), q: filters.q });
    return api.get<{ organizations: AdminOrganization[]; page: number; pageSize: number; total: number }>(
      `/admin/organizations?${search}`,
      signal,
    );
  },
  adminGetOrganizationDetail: (id: string) => api.get<any>(`/admin/organizations/${id}`),
  adminUpdateOrgControls: (id: string, payload: any) =>
    api.patch<{ organization: any }>(`/admin/organizations/${id}/controls`, payload),
  adminGetRevenueSummary: (signal?: AbortSignal) => api.get<{
    b2b: { revenueInr: number; totalOrganizations: number; activeOrgSeats: number };
    b2c: { revenueInr: number; capturedPayments: number };
    totalRevenueInr: number;
  }>('/admin/revenue/summary', signal),
};
