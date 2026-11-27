import { useMutation, useQueryClient } from '@tanstack/react-query';

import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export type AllocationStatus
  = | 'assigned'
    | 'accepted'
    | 'active'
    | 'completed'
    | 'rejected'
    | 'cancelled';

export type Allocation = {
  id: number;
  studentId: number;
  teacherId: number;
  student: {
    id: number;
    name: string;
    studentClass?: string;
    locality?: string;
    preferredTiming?: string;
    subjects?: string[];
  } | null;
  teacher: { id: number; name: string; primarySubject?: string } | null;
  subject: string;
  status: AllocationStatus;
  allocationNotes?: string | null;
  allocatedAt?: string;
  statusHistory?: {
    status: string;
    reason?: string | null;
    changedAt?: string;
    previousStatus?: string | null;
  }[];
  createdAt: string;
  updatedAt: string;
};

export type Paginated<T> = {
  docs: T[];
  totalDocs: number;
  totalPages?: number;
  page?: number;
  limit?: number;
  hasNextPage?: boolean;
};

export const allocationKeys = {
  my: ['teacher', 'allocations'] as const,
};

export function useMyAllocations() {
  return useQuery({
    queryKey: allocationKeys.my,
    queryFn: async () => {
      const res = await client.get('/api/teacher-allocations/my', {
        params: { limit: 100, sort: '-allocatedAt' },
      });
      return unwrap<Paginated<Allocation>>(res.data);
    },
  });
}

export function useUpdateMyAllocationStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: number; status: 'accepted' | 'rejected'; reason?: string }) => {
      const res = await client.patch(`/api/teacher-allocations/${vars.id}/status`, {
        status: vars.status,
        ...(vars.reason ? { reason: vars.reason } : {}),
      });
      return unwrap<Allocation>(res.data);
    },
    // Optimistic: the card moves to Accepted/Rejected instantly; rolled back if the request fails.
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: allocationKeys.my });
      const previous = qc.getQueryData<Paginated<Allocation>>(allocationKeys.my);
      if (previous) {
        qc.setQueryData<Paginated<Allocation>>(allocationKeys.my, {
          ...previous,
          docs: previous.docs.map(a => (a.id === vars.id ? { ...a, status: vars.status } : a)),
        });
      }
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous)
        qc.setQueryData(allocationKeys.my, context.previous);
    },
    // The allocation also changes its detail screen, payouts etc., so refresh all teacher data.
    onSettled: () => qc.invalidateQueries({ queryKey: ['teacher'] }),
  });
}

export function splitAllocations(docs: Allocation[] = []) {
  return {
    pending: docs.filter(a => a.status === 'assigned'),
    accepted: docs.filter(a => a.status === 'accepted'),
    active: docs.filter(a => a.status === 'active'),
    closed: docs.filter(a => ['completed', 'rejected', 'cancelled'].includes(a.status)),
  };
}
