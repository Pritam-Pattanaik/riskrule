import { api } from './api';

export type AdminOrganizationStatus = 'ACTIVE' | 'TRIAL' | 'SUSPENDED';

interface AdminOrganization {
  id: string;
  name: string;
  orgCode: string;
  owner: { fullName: string | null; email: string | null } | null;
  planType: string;
  status: AdminOrganizationStatus;
  activeStudents: number;
  seatLimit: number;
  activeStaff: number;
  staffLimit: number;
  storageUsedBytes: string;
  storageLimitBytes: string;
  totalRevenueInr: number;
}

export interface AdminOrganizationControls {
  status?: AdminOrganizationStatus;
  seatLimit?: number;
  staffLimit?: number;
  storageLimitBytes?: string;
  aiCreditsLimit?: number;
}

export interface AdminOrganizationDetail {
  organization: {
    id: string; name: string; orgCode: string; status: AdminOrganizationStatus; planType: string;
    owner: { fullName: string | null; email: string } | null;
    seatLimit: number; staffLimit: number; storageUsedBytes: string; storageLimitBytes: string;
    aiCreditsUsed: number; aiCreditsLimit: number; updatedAt: string;
    members: Array<{ id: string; fullName: string | null; orgLoginId: string; role: string; status: string }>;
  };
  batches: Array<{ id: string; name: string; isActive: boolean; _count: { students: number; teachers: number } }>;
  payments: Array<{ id: string; amount: number; currency: string; paymentKind: string; status: string; createdAt: string }>;
  subscriptions: Array<{ id: string; planType: string; status: string; currentPeriodEnd: string | null }>;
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

export interface OrgAnalyticsResponse {
  topMistakes: Array<{ mistake: string; count: number }>;
  leaderboardEnabled: boolean;
  leaderboard: Array<{ orgLoginId: string; fullName: string | null; avgDisciplineScore: number; tradesCount: number }>;
}

interface OrgBillingStatus {
  organization: {
    status: string; planType: string; aiCreditsUsed: number; aiCreditsLimit: number;
  } | null;
  seats: { activeStudents: number; studentSeatLimit: number; activeStaff: number; staffSeatLimit: number };
  subscription: { planType: string; seatCount: number; currentPeriodEnd: string | null } | null;
  payments: Array<{ id: string; amount: number; currency: string; status: string; reviewReason: string | null; createdAt: string }>;
}

interface OrgPlanTier {
  minSeats: number;
  maxSeats: number;
  monthlyPricePerSeatPaise: number;
  annualPricePerSeatPaise: number;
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

  getStudents: (batchId?: string, signal?: AbortSignal) =>
    api.get<{ students: OrgStudentSummary[] }>(`/org/students${batchId ? `?batchId=${encodeURIComponent(batchId)}` : ''}`, signal),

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

  getStaff: (signal?: AbortSignal) => api.get<{
    staff: any[];
    settings: { staffHidePnl: boolean; leaderboardEnabled: boolean } | null;
  }>('/org/staff', signal),

  createStaff: (payload: {
    role: 'ORG_ADMIN' | 'TEACHER' | 'STAFF';
    fullName: string;
    orgLoginId: string;
    email: string;
    password?: string;
    batchIds?: string[];
  }) => api.post<{ credential: ProvisionedCredential }>('/org/staff', payload),

  getBatches: (signal?: AbortSignal) => api.get<{ batches: any[] }>('/org/batches', signal),

  createBatch: (payload: { name: string; description?: string }) =>
    api.post<{ batch: any }>('/org/batches', payload),

  updateBatchRules: (batchId: string, payload: any) =>
    api.put<{ ruleTemplate: any }>(`/org/batches/${batchId}/rules`, payload),

  assignBatchMembers: (batchId: string, payload: { studentMemberIds?: string[]; teacherMemberIds?: string[] }) =>
    api.post<{ success: boolean }>(`/org/batches/${batchId}/assign`, payload),

  replaceMemberBatches: (memberId: string, batchIds: string[]) =>
    api.put<{ batchIds: string[] }>(`/org/members/${encodeURIComponent(memberId)}/batches`, { batchIds }),

  getAnalytics: (signal?: AbortSignal) => api.get<OrgAnalyticsResponse>('/org/analytics', signal),

  updateSettings: (payload: { name?: string; staffHidePnl?: boolean; leaderboardEnabled?: boolean }) =>
    api.patch<{ organization: any }>('/org/settings', payload),

  getAuditLogs: (signal?: AbortSignal) => api.get<{
    logs: Array<{ id: string; action: string; details: string | null; timestamp: string }>;
  }>('/org/audit-logs', signal),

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
  getOrgPlans: (signal?: AbortSignal) => api.get<{ plans: Record<string, OrgPlanTier>; currency: string }>('/payment/org/plans', signal),
  getOrgBillingStatus: (signal?: AbortSignal) => api.get<OrgBillingStatus>('/payment/org/status', signal),
  createOrgOrder: (payload: { planType: string; billingCycle: 'monthly' | 'annual'; seatCount: number }) =>
    api.post<any>('/payment/org/create-order', payload),
  addOrgSeats: (additionalSeats: number) => api.post<any>('/payment/org/add-seats', { additionalSeats }),
  verifyOrgPayment: (payload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
    api.post<{ activated: boolean; requiresReview: boolean }>('/payment/org/verify', payload),

  // Super Admin Org Control Plane
  adminGetOrganizations: (filters: { page: number; q: string; status?: AdminOrganizationStatus }, signal?: AbortSignal) => {
    const search = new URLSearchParams({ page: String(filters.page), q: filters.q });
    if (filters.status) search.set('status', filters.status);
    return api.get<{ organizations: AdminOrganization[]; page: number; pageSize: number; total: number }>(
      `/admin/organizations?${search}`,
      signal,
    );
  },
  adminGetOrganizationDetail: (id: string, signal?: AbortSignal) =>
    api.get<AdminOrganizationDetail>(`/admin/organizations/${encodeURIComponent(id)}`, signal),
  adminUpdateOrgControls: (id: string, payload: AdminOrganizationControls) =>
    api.patch<{ organization: Omit<AdminOrganizationDetail['organization'], 'owner' | 'members'> }>(
      `/admin/organizations/${encodeURIComponent(id)}/controls`, payload,
    ),
  adminGetRevenueSummary: (signal?: AbortSignal) => api.get<{
    b2b: { revenueInr: number; totalOrganizations: number; activeOrgSeats: number };
    b2c: { revenueInr: number; capturedPayments: number };
    totalRevenueInr: number;
  }>('/admin/revenue/summary', signal),
};
