import type {
  AdminAnalytics,
  AuthUser,
  Complaint,
  ComplaintFeedback,
  ComplaintPriority,
  ComplaintStatus,
  DuplicateCandidate,
  NotificationItem,
  PublicSummary,
} from './types';

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`
    );
  }
  return data as T;
}

export const api = {
  getPublicSummary(): Promise<PublicSummary> {
    return requestJson<PublicSummary>('/api/public/summary');
  },

  registerUser(payload: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    confirmPassword: string;
  }) {
    return requestJson<{ message: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginUser(payload: { email: string; password: string }) {
    return requestJson<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  forgotPassword(payload: { email: string; mobile: string }) {
    return requestJson<{
      ok: boolean;
      resetCode: string;
      expiresAt: string;
      message: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetPassword(payload: {
    email: string;
    code: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    return requestJson<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProfile(
    token: string,
    payload: {
      fullName: string;
      mobile: string;
      currentPassword?: string;
      newPassword?: string;
    }
  ) {
    return requestJson<{ token: string; user: AuthUser }>(
      '/api/user/profile',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  checkDuplicatePole(token: string, poleNumber: string) {
    const params = new URLSearchParams({ poleNumber });
    return requestJson<{ duplicates: DuplicateCandidate[] }>(
      `/api/complaints/check-duplicate?${params.toString()}`,
      {},
      token
    );
  },

  createComplaint(token: string, formData: FormData) {
    return requestJson<{ message: string; complaint: Complaint }>(
      '/api/complaints',
      {
        method: 'POST',
        body: formData,
      },
      token
    );
  },

  getMyComplaints(token: string, status?: string, q?: string) {
    const params = new URLSearchParams();
    if (status && status !== 'All') params.set('status', status);
    if (q) params.set('q', q);
    const qs = params.toString();
    return requestJson<{ complaints: Complaint[] }>(
      `/api/complaints/mine${qs ? `?${qs}` : ''}`,
      {},
      token
    );
  },

  trackComplaints(token: string, q: string) {
    const params = new URLSearchParams({ q });
    return requestJson<{ complaints: Complaint[] }>(
      `/api/complaints/track?${params.toString()}`,
      {},
      token
    );
  },

  submitFeedback(
    token: string,
    complaintId: number,
    payload: { rating: number; comment: string }
  ) {
    return requestJson<{ feedback: ComplaintFeedback }>(
      `/api/complaints/${complaintId}/feedback`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  getNotifications(token: string) {
    return requestJson<{ notifications: NotificationItem[] }>(
      '/api/notifications',
      {},
      token
    );
  },

  markNotificationRead(token: string, id: number) {
    return requestJson<{ ok: boolean }>(
      `/api/notifications/${id}/read`,
      { method: 'PATCH' },
      token
    );
  },

  markAllNotificationsRead(token: string) {
    return requestJson<{ ok: boolean }>(
      '/api/notifications/read-all',
      { method: 'POST' },
      token
    );
  },

  getAdminAuthStatus() {
    return requestJson<{
      configured: boolean;
      mode: 'env' | 'claimed' | 'setup_required';
    }>('/api/admin/auth-status');
  },

  bootstrapAdmin(payload: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) {
    return requestJson<{ token: string; user: AuthUser }>('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginAdmin(payload: { email: string; password: string }) {
    return requestJson<{ token: string; user: AuthUser }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminAnalytics(token: string) {
    return requestJson<AdminAnalytics>('/api/admin/analytics', {}, token);
  },

  getAdminComplaints(
    token: string,
    filters: { status?: string; priority?: string; category?: string; q?: string } = {}
  ) {
    const params = new URLSearchParams();
    if (filters.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters.priority && filters.priority !== 'All')
      params.set('priority', filters.priority);
    if (filters.category && filters.category !== 'All')
      params.set('category', filters.category);
    if (filters.q) params.set('q', filters.q);
    const qs = params.toString();
    return requestJson<{ complaints: Complaint[] }>(
      `/api/admin/complaints${qs ? `?${qs}` : ''}`,
      {},
      token
    );
  },

  updateAdminComplaint(
    token: string,
    id: number,
    payload: {
      status: ComplaintStatus;
      priority: ComplaintPriority;
      adminResponse: string;
    }
  ) {
    return requestJson<{ message: string; complaint: Complaint }>(
      `/api/admin/complaints/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token
    );
  },
};
