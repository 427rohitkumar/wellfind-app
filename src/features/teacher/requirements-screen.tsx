import { useRouter } from 'expo-router';
import * as React from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chips, QueryState, Screen, StatCard } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { AllocationCard } from './allocation-card';
import { useMyAllocations } from './api';
import { TeacherDemoRequestsCard } from './demo-requests-card';

const FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Pending Reply', value: 'assigned' },
  { label: 'Confirmed', value: 'accepted' },
  { label: 'Active', value: 'active' },
  { label: 'Rejected', value: 'rejected' },
];

/** "Requirements": student tuition requests sent to the teacher to review and accept/reject. */
export function RequirementsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useMyAllocations();
  const [status, setStatus] = React.useState('all');
  const all = q.data?.docs ?? [];
  const count = (...s: string[]) => all.filter(a => s.includes(a.status)).length;
  const rows = all.filter(a => status === 'all' || a.status === status);

  return (
    <Screen
      title="Requirements"
      subtitle="Review student tuition requests and respond"
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
      bottomInset={insets.bottom + 70}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 10 }}>
        <StatCard label="Total requests" value={all.length} tone="info" />
        <StatCard label="Pending reply" value={count('assigned')} tone="warn" />
        <StatCard label="Confirmed / Active" value={count('accepted', 'active')} tone="ok" />
        <StatCard label="Rejected" value={count('rejected')} tone="muted" />
      </ScrollView>
      <Chips options={FILTERS} value={status} onChange={setStatus} />
      <QueryState
        isLoading={q.isLoading}
        error={q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => q.refetch()}
        isEmpty={rows.length === 0}
        emptyTitle="No requirements here"
        emptyMessage={status === 'all' ? 'New student tuition requests from Wellfind appear here.' : 'No requirements in this filter.'}
      >
        {rows.map(a => (
          <AllocationCard
            key={a.id}
            item={a}
            onPress={() => router.push(`/teacher-student/${a.id}` as any)}
          />
        ))}
      </QueryState>
      <TeacherDemoRequestsCard />
    </Screen>
  );
}
