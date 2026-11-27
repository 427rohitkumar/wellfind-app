import { useMutation, useQueryClient } from '@tanstack/react-query';

import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export function inr(v?: number | null) {
  return v === null || v === undefined ? '—' : `₹${Math.round(v).toLocaleString('en-IN')}`;
}

export type Payment = {
  id: number;
  category: string;
  status: 'paid' | 'created' | 'failed' | 'refunded';
  amount: number;
  mode: string | null;
  method: string | null;
  payerName: string | null;
  payerEmail: string | null;
  description: string | null;
  paidAt: string | null;
  createdAt: string;
  failureReason: string | null;
};

export type PaymentStats = {
  totals: {
    collected: number;
    collectedToday: number;
    collected7d: number;
    collected30d: number;
    paidCount: number;
    pendingCount: number;
    failedCount: number;
    successRate: number | null;
    averageTicket: number;
    testCount?: number;
    testCollected?: number;
  };
  byCategory: { key: string; label: string; collected: number; paidCount: number; pendingCount: number; failedCount: number }[];
  months: { month: string; label: string; total: number }[];
  gateway?: { configured: boolean; mode: string };
};

export type FinanceSummary = {
  totals: {
    liveAllocations: number;
    withoutTerms: number;
    expectedMonthlyFees: number;
    expectedCommission: number;
    expectedTeacherPayouts: number;
  };
  allocations: {
    id: number;
    studentName: string;
    studentClass: string;
    teacherName: string;
    subject: string;
    status: string;
    monthlyFee: number | null;
    commissionAmount: number | null;
    commissionPercent: number | null;
    teacherPayout: number | null;
  }[];
  teachers: { teacherId: number; teacherName: string; students: number; monthlyFee: number; commission: number; payout: number }[];
};

export type PayoutRow = {
  allocationId: number;
  teacherName: string | null;
  studentName: string | null;
  studentClass: string | null;
  subject: string;
  month: string;
  due: number | null;
  status: 'paid' | 'pending';
  payoutId: number | null;
  amount: number | null;
  paidAt: string | null;
  reference: string | null;
};

export function usePaymentStats() {
  return useQuery({
    queryKey: ['admin', 'payments', 'stats'],
    queryFn: async () => unwrap<PaymentStats>((await client.get('/api/admin/payments/stats')).data),
  });
}

export function useFinanceSummary() {
  return useQuery({
    queryKey: ['admin', 'payments', 'finance'],
    queryFn: async () => unwrap<FinanceSummary>((await client.get('/api/admin/payments/finance')).data),
  });
}

export function usePayments(params: { category?: string; status?: string } = {}) {
  return useQuery({
    queryKey: ['admin', 'payments', 'list', params],
    queryFn: async () => {
      const q: Record<string, string> = { limit: '50' };
      Object.entries(params).forEach(([k, v]) => {
        if (v && v !== 'all')
          q[k] = v;
      });
      const data = unwrap<{ docs: Payment[]; totalDocs: number }>((await client.get('/api/admin/payments', { params: q })).data);
      return data;
    },
  });
}

export function usePayouts(month: string) {
  return useQuery({
    queryKey: ['admin', 'payments', 'payouts', month],
    queryFn: async () =>
      unwrap<{ rows: PayoutRow[]; totals: { received: number; pending: number; paidCount: number; pendingCount: number } }>(
        (await client.get('/api/admin/payments/payouts', { params: { month } })).data,
      ),
  });
}

export function useRecordPayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { allocationId: number; month: string; amount: number; paidAt: string; reference?: string }) =>
      unwrap<any>((await client.post('/api/admin/payments/payouts', body)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}

export function useUndoPayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => unwrap<any>((await client.delete(`/api/admin/payments/payouts/${id}`)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });
}
