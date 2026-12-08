import type { OnlineTestInfo } from './online-test-card';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export type ExtraScore = { label: string; score: number; level?: string | null };

export type EntryTestReport = {
  iqScore: number | null;
  creativityScore: number | null;
  academicScore: number | null;
  iqLevel: string | null;
  creativityLevel: string | null;
  academicLevel: string | null;
  extraScores: ExtraScore[];
  strengths: string | null;
  improvementAreas: string | null;
  recommendation: string | null;
  hoursPerWeek: number | null;
  testerNotes: string | null;
};

/** A booked entry (capability) test allocated to the signed-in teacher. */
export type EntryTest = {
  id: number;
  status: 'scheduled' | 'conducted' | 'report_ready';
  mode?: 'physical' | 'digital';
  questionPaper?: { code: string; title: string } | null;
  onlineTest?: OnlineTestInfo;
  scheduledAt: string | null;
  venue: string | null;
  schedulingNote: string | null;
  canEnterResult: boolean;
  student: {
    name: string;
    studentClass: string;
    subjects: string[];
    locality: string | null;
    preferredTiming: string | null;
    phoneNumber: string | null;
  } | null;
  report: EntryTestReport | null;
};

export const ENTRY_TEST_STATUS = { scheduled: 'To be taken', conducted: 'Draft saved', report_ready: 'Submitted' } as const;
export const ENTRY_TEST_TONE = { scheduled: 'warn', conducted: 'info', report_ready: 'ok' } as const;

export function useMyTests() {
  return useQuery({
    queryKey: ['teacher', 'tests'],
    queryFn: async () => unwrap<{ docs: EntryTest[] }>((await client.get('/api/teachers/me/tests')).data),
  });
}

export function useMyTest(id: number) {
  return useQuery({
    queryKey: ['teacher', 'tests', id],
    enabled: id > 0,
    queryFn: async () => unwrap<EntryTest>((await client.get(`/api/teachers/me/tests/${id}`)).data),
  });
}

export function useSaveTestResult(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { report: Record<string, unknown>; submit: boolean }) =>
      unwrap<EntryTest>((await client.patch(`/api/teachers/me/tests/${id}`, body)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['teacher'] }),
  });
}
