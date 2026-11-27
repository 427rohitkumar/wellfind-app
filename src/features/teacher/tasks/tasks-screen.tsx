import { useRouter } from 'expo-router';
import * as React from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chips, QueryState, Screen, StatCard } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { AllocationCard } from '../allocation-card';
import { useMyAllocations } from '../api';

const FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'New requests', value: 'assigned' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'Active', value: 'active' },
  { label: 'Completed', value: 'completed' },
  { label: 'Rejected', value: 'rejected' },
];

/** "My Students": every student allocated to the teacher. Tap one to open the full student page. */
export function TasksScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useMyAllocations();
  const [status, setStatus] = React.useState('all');
  const all = q.data?.docs ?? [];
  const count = (...s: string[]) => all.filter(a => s.includes(a.status)).length;
  const rows = all.filter(a => status === 'all' || a.status === status);

  return (
    <Screen title="My Students" subtitle="Students Wellfind has allocated to you" refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottomInset={insets.bottom + 70}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 10 }}>
        <StatCard label="All students" value={all.length} tone="info" />
        <StatCard label="New requests" value={count('assigned')} tone="warn" />
        <StatCard label="Teaching now" value={count('accepted', 'active')} tone="ok" />
        <StatCard label="Completed" value={count('completed')} tone="muted" />
      </ScrollView>
      <Chips options={FILTERS} value={status} onChange={setStatus} />
      <QueryState
        isLoading={q.isLoading}
        error={q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => q.refetch()}
        isEmpty={rows.length === 0}
        emptyTitle="No students here"
        emptyMessage={status === 'all' ? 'They appear as soon as Wellfind allocates one to you.' : 'No students in this list.'}
      >
        {rows.map(a => <AllocationCard key={a.id} item={a} onPress={() => router.push(`/teacher-student/${a.id}` as any)} />)}
      </QueryState>
    </Screen>
  );
}
