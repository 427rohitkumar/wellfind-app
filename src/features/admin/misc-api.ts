import { useMutation, useQueryClient } from '@tanstack/react-query';

import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export type AnalyticsOverview = {
  kpis: Record<string, { value: number; change: number }>;
  summary: { engagedSessions: number; keyEvents: number; returningUsers: number };
  trend: { date: string; activeUsers: number; newUsers: number; sessions: number; views: number }[];
  channels: { channel: string; sessions: number; users: number; engagementRate: number; keyEvents: number }[];
  landingPages: { path: string; title: string; views: number; users: number }[];
  devices: { label: string; value: number }[];
  geography: { label: string; value: number }[];
  topEvents: { name: string; count: number; keyEvent: boolean }[];
};

export function useAnalytics(period: string) {
  return useQuery({
    queryKey: ['admin', 'analytics', period],
    retry: false,
    queryFn: async () => unwrap<AnalyticsOverview>((await client.get('/api/admin/analytics/overview', { params: { period } })).data),
  });
}

export type MailLog = {
  id: number;
  recipient: string;
  recipientName: string | null;
  template: string;
  subject: string;
  status: 'queued' | 'sent' | 'failed' | 'skipped';
  error: string | null;
  attempts: number;
  sentAt: string | null;
  createdAt: string;
};

export function useMailLogs(params: { status?: string; search?: string }) {
  return useQuery({
    queryKey: ['admin', 'mail', 'logs', params],
    queryFn: async () => {
      const q: Record<string, string> = { limit: '50' };
      Object.entries(params).forEach(([k, v]) => {
        if (v && v !== 'all')
          q[k] = v;
      });
      return unwrap<{ docs: MailLog[]; totalDocs: number }>((await client.get('/api/admin/mail/logs', { params: q })).data);
    },
  });
}

export type MyProfile = {
  email: string;
  role: string;
  name: string | null;
  phone: string | null;
  gender: string | null;
  avatar: string | null;
  teacher?: {
    id?: number;
    applicationId?: number | null;
    primarySubject?: string | null;
    otherSubjects?: string[];
    locality?: string | null;
    preferredTiming?: string | null;
    availabilityStatus?: string | null;
    availability?: string | null;
    classLevels?: string[] | string | null;
    approvalStatus?: string | null;
    about?: string | null;
    qualification?: string | null;
    experienceYears?: number | string | null;
    registrationFee?: any;
  } | null;
};

export function useMyProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: async () => unwrap<MyProfile>((await client.get('/api/profile')).data),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name?: string; phone?: string; gender?: string | null }) =>
      unwrap<MyProfile>((await client.patch('/api/profile', body)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await client.post('/api/uploads', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return unwrap<{ avatar: string }>(res.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

export function useDeleteAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await client.delete('/api/uploads/avatar');
      return unwrap<{ avatar: null }>(res.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
