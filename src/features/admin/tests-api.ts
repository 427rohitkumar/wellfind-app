import type { OnlineTestInfo } from '@/features/teacher/entry-tests/online-test-card';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export type TestReport = {
  iqScore: number | null;
  creativityScore: number | null;
  academicScore: number | null;
  iqLevel: string | null;
  creativityLevel: string | null;
  academicLevel: string | null;
  extraScores?: { label: string; score: number; level: string | null }[];
  strengths: string | null;
  improvementAreas: string | null;
  recommendation: string | null;
  hoursPerWeek: number | null;
  testerNotes: string | null;
  reportedAt: string | null;
};

export type EnquiryTest = {
  id: number;
  mode: 'physical' | 'digital';
  fee: number;
  status: 'requested' | 'scheduled' | 'conducted' | 'report_ready' | 'cancelled';
  payment: { status: 'pending' | 'paid' | 'waived'; paidAt: string | null; reference: string | null; note: string | null };
  studentEnquiryId: number | null;
  student: {
    id: number;
    name: string;
    phoneNumber: string;
    studentClass: string;
    subjects: string[];
    locality?: string | null;
    preferredTiming?: string | null;
    enquiryStatus?: string;
  } | null;
  tester: { id: number; email?: string; role?: string } | null;
  questionPaperId?: number | null;
  questionPaper?: { code: string; title: string } | null;
  onlineTest?: OnlineTestInfo;
  scheduledAt: string | null;
  venue: string | null;
  schedulingNote: string | null;
  conductedAt: string | null;
  report: TestReport | null;
  history: { type: string; at: string; note: string | null }[];
  createdAt: string;
};

export type TestList = {
  docs: EnquiryTest[];
  totalDocs: number;
  fees: { physical: number; digital: number };
  counts: { requested: number; awaitingPayment: number; scheduled: number; conducted: number; reportReady: number };
};

export type Tester = { id: number; email: string; role: string; name: string };

export function useTests(params: { status?: string; mode?: string; payment?: string; search?: string } = {}) {
  return useQuery({
    queryKey: ['admin', 'tests', params],
    queryFn: async () => {
      const q: Record<string, string> = { limit: '50' };
      Object.entries(params).forEach(([k, v]) => {
        if (v && v !== 'all')
          q[k] = v;
      });
      const res = await client.get('/api/admin/enquiry-tests', { params: q });
      return unwrap<TestList>(res.data);
    },
  });
}

export function useTest(id: number) {
  return useQuery({
    queryKey: ['admin', 'tests', 'detail', id],
    enabled: id > 0,
    queryFn: async () => {
      const res = await client.get(`/api/admin/enquiry-tests/${id}`);
      return unwrap<EnquiryTest>(res.data);
    },
  });
}

export function useTesters() {
  return useQuery({
    queryKey: ['admin', 'tests', 'testers'],
    queryFn: async () => {
      const res = await client.get('/api/admin/enquiry-tests/testers');
      const data = unwrap<any>(res.data);
      return (Array.isArray(data) ? data : (data?.docs ?? [])) as Tester[];
    },
  });
}

export type PublishedPaper = { id: number; code: string; title: string; studentClass: string; mode: 'both' | 'physical' | 'digital' };

export function usePublishedPapers() {
  return useQuery({
    queryKey: ['admin', 'tests', 'papers'],
    queryFn: async () => {
      const res = await client.get('/api/admin/question-papers', { params: { status: 'published', testCategory: 'growth_checkup' } });
      const data = unwrap<any>(res.data);
      return (Array.isArray(data) ? data : (data?.docs ?? [])) as PublishedPaper[];
    },
  });
}

export function useUpdateTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: number; body: Record<string, unknown> }) => {
      const res = await client.patch(`/api/admin/enquiry-tests/${vars.id}`, vars.body);
      return unwrap<EnquiryTest>(res.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}

export function useRequestTest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { studentEnquiryId: number; mode: 'physical' | 'digital' }) => {
      const res = await client.post('/api/admin/enquiry-tests', vars);
      return unwrap<EnquiryTest>(res.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}

/** Tests already requested for one enquiry. */
export function useEnquiryTests(enquiryId: number) {
  return useQuery({
    queryKey: ['admin', 'tests', 'enquiry', enquiryId],
    enabled: enquiryId > 0,
    queryFn: async () => {
      const res = await client.get('/api/admin/enquiry-tests', { params: { enquiry: String(enquiryId), limit: '20' } });
      return unwrap<TestList>(res.data).docs;
    },
  });
}
