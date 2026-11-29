import { useMutation, useQueryClient } from '@tanstack/react-query';

import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export type Slot = { day: string; startTime: string; endTime: string };
export type Session = { id: number; day: string; startTime: string; endTime: string; status: 'scheduled' | 'taught' | 'missed' | 'cancelled'; topic: string | null; notes: string | null };
export type Work = {
  id: number;
  kind: 'assignment' | 'test';
  /** Set for tests only. */
  period?: 'weekly' | 'monthly' | 'other' | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: 'assigned' | 'submitted' | 'graded' | 'missed';
  marks: number | null;
  maxMarks: number | null;
  feedback: string | null;
};
export type StudentDetail = {
  id: number;
  status: string;
  subject: string;
  allocatedAt: string;
  notes: string | null;
  timetable: Slot[];
  canRecord: boolean;
  student: {
    name: string;
    gender: string | null;
    studentClass: string;
    subjects: string[];
    customSubject: string | null;
    locality: string;
    customLocality: string | null;
    fullAddress?: string | null;
    addressLandmark?: string | null;
    pincode?: string | null;
    preferredTiming: string;
    learningNotes: string | null;
    parentName: string | null;
    phoneNumber: string | null;
  };
  learningTargets?: { id?: string | null; title: string; period: string; targetDate: string | null; status: string; notes: string | null }[];
  assessment: {
    status: string;
    mode: string;
    report: {
      iqScore: number;
      creativityScore: number;
      academicScore: number;
      iqLevel: string;
      creativityLevel: string;
      academicLevel: string;
      extraScores?: { label: string; score: number; level: string | null }[];
      hoursPerWeek: number | null;
      recommendation: string | null;
      strengths: string | null;
      improvementAreas: string | null;
    } | null;
  } | null;
  stats: { taught: number; missed: number; upcoming: number; pendingWork: number; gradedWork: number };
};

export const DAYS: [string, string][] = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
];

export function fmtTime(t?: string) {
  if (!t)
    return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

const base = (id: number) => `/api/teacher-allocations/${id}`;

export function useStudentDetail(id: number) {
  return useQuery({
    queryKey: ['teacher', 'detail', id],
    enabled: id > 0,
    queryFn: async () => unwrap<StudentDetail>((await client.get(`${base(id)}/detail`)).data),
  });
}

export function useSessions(id: number, month: string) {
  return useQuery({
    queryKey: ['teacher', 'sessions', id, month],
    queryFn: async () => unwrap<{ sessions: Session[]; planned: Slot[] & { day: string }[]; canRecord: boolean }>((await client.get(`${base(id)}/sessions`, { params: { month } })).data),
  });
}

export function useWork(id: number) {
  return useQuery({
    queryKey: ['teacher', 'work', id],
    queryFn: async () => unwrap<{ docs: Work[] }>((await client.get(`${base(id)}/work`)).data),
  });
}

/** Any change under one allocation refreshes everything for the teacher. */
function useTeacherMutation<V>(fn: (vars: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher'] }),
  });
}

export function useSaveTimetable() {
  return useTeacherMutation(async (v: { id: number; slots: Slot[] }) => client.put(`${base(v.id)}/timetable`, { slots: v.slots }));
}

export function useSaveSession() {
  return useTeacherMutation(async (v: { id: number; sid?: number; body: Record<string, unknown> }) =>
    v.sid ? client.patch(`${base(v.id)}/sessions/${v.sid}`, v.body) : client.post(`${base(v.id)}/sessions`, v.body));
}

export function useDeleteSession() {
  return useTeacherMutation(async (v: { id: number; sid: number }) => client.delete(`${base(v.id)}/sessions/${v.sid}`));
}

export function useSaveWork() {
  return useTeacherMutation(async (v: { id: number; wid?: number; body: Record<string, unknown> }) =>
    v.wid ? client.patch(`${base(v.id)}/work/${v.wid}`, v.body) : client.post(`${base(v.id)}/work`, v.body));
}

export function useDeleteWork() {
  return useTeacherMutation(async (v: { id: number; wid: number }) => client.delete(`${base(v.id)}/work/${v.wid}`));
}

/* ------------------------------ Portal data ------------------------------ */

export type PayoutRow = {
  allocationId: number;
  studentName: string | null;
  studentClass: string | null;
  subject: string;
  month: string;
  due: number | null;
  status: 'paid' | 'pending';
  amount: number | null;
  paidAt: string | null;
  reference: string | null;
};

export function useMyPayouts() {
  return useQuery({
    queryKey: ['teacher', 'payouts'],
    queryFn: async () =>
      unwrap<{ rows: PayoutRow[]; totals: { received: number; pending: number; paidCount: number; pendingCount: number } }>((await client.get('/api/teachers/me/payouts')).data),
  });
}

export type TeacherMe = {
  id?: number;
  name?: string;
  primarySubject?: string;
  locality?: string;
  availabilityStatus?: string;
  approvalStatus?: string;
  status?: string;
  registrationFee?: { status: string; amount: number; currency?: string; year?: string; paymentDate?: string; transactionRef?: string };
};

export function useTeacherMe() {
  return useQuery({
    queryKey: ['teacher', 'me'],
    queryFn: async () => unwrap<TeacherMe>((await client.get('/api/teachers/me')).data),
  });
}

export type AppDocument = {
  uploaded: boolean;
  id: number | null;
  url: string | null;
  fileName: string | null;
  uploadedAt: string | null;
  mimeType: string | null;
};

export type MyApplication = {
  id?: number;
  status: string;
  approved: boolean;
  rejected: boolean;
  fullName: string;
  primarySubject: string;
  classLevel: string;
  teachingLocality: string;
  submittedAt: string;
  registrationFee: {
    status: string;
    paidAt?: string | null;
    submittedAt?: string | null;
    amount?: number;
    transactionRef?: string | null;
  };
  payment?: {
    online: { enabled: boolean; mode?: string | null; keyId?: string | null };
    renewal: boolean;
    canPay: boolean;
    instructions: {
      upiId: string | null;
      payeeName: string;
      upiLink: string | null;
      amount: number;
      currency: string;
    };
  };
  documents?: {
    canUpload: boolean;
    aadhaar: AppDocument;
    qualification: AppDocument;
  };
  history?: { to: string; at: string }[];
};

export function useMyApplication() {
  return useQuery({
    queryKey: ['teacher', 'application'],
    retry: false,
    queryFn: async () => unwrap<MyApplication>((await client.get('/api/teacher-applications/me')).data),
  });
}

/** Upload Aadhaar and/or Qualification documents */
export function useUploadDocuments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await client.post('/api/teacher-applications/me/documents', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return unwrap(res.data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['teacher'] });
    },
  });
}

/** Submit offline payment reference (UPI / Bank transfer) */
export function useSubmitPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { method: 'upi' | 'bank_transfer' | 'other'; transactionRef: string }) => {
      const res = await client.post('/api/teacher-applications/me/payment', body);
      return unwrap(res.data);
    },
    onSuccess: () => {
      // Payment status also lives on `teacher/me` (registration fee), so refresh both.
      qc.invalidateQueries({ queryKey: ['teacher'] });
    },
  });
}

/** Create online payment order (Razorpay) */
export function useCreatePaymentOrder() {
  return useMutation({
    mutationFn: async () => {
      const res = await client.post('/api/teacher-applications/me/payment/order');
      return unwrap<{
        keyId: string;
        mode: string;
        orderId: string;
        amountPaise: number;
        currency: string;
        name: string;
        description: string;
        prefill: { name: string; email: string; contact: string };
      }>(res.data);
    },
  });
}

export function inr(v?: number | null) {
  return v === null || v === undefined ? '—' : `₹${Math.round(v).toLocaleString('en-IN')}`;
}
