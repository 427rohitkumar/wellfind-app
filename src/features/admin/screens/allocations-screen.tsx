import type { Allocation } from '../api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Alert, Text, View } from 'react-native';

import { showMessage } from 'react-native-flash-message';
import { Button, Card, Chips, COLORS, formatDate, prettify, QueryState, Screen, SearchBar, StatusBadge, useDebounced } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { usePermissions } from '@/lib/hooks/use-permissions';
import { useAdminAllocationStatus, useAllocations, useStudents } from '../api';

const STATUS_OPTIONS = [
  { label: 'All', value: 'all' },
  { label: 'Assigned', value: 'assigned' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'Active', value: 'active' },
  { label: 'Completed', value: 'completed' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Cancelled', value: 'cancelled' },
];
const LIVE = ['assigned', 'accepted', 'active'];

/** Admin-permitted transitions (teacher handles accept/reject). */
const NEXT: Record<string, string[]> = {
  assigned: ['cancelled'],
  accepted: ['active', 'cancelled'],
  active: ['completed', 'cancelled'],
};

export function AllocationsScreen() {
  const router = useRouter();
  const [tab, setTab] = React.useState('awaiting');
  const [status, setStatus] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const debounced = useDebounced(search.trim());
  const all = useAllocations({ status: 'all' });
  const filtered = useAllocations({ status });
  const students = useStudents({ status: 'active', search: debounced });

  const liveStudentIds = new Set((all.data?.docs ?? []).filter(a => LIVE.includes(a.status)).map(a => String(a.student?.id ?? (a as any).studentId)));
  const waiting = (students.data?.docs ?? []).filter(s => !liveStudentIds.has(String(s.id)));
  const docs = filtered.data?.docs ?? [];
  const busy = tab === 'awaiting' ? students.isLoading || all.isLoading : filtered.isLoading;
  const refetch = () => {
    void all.refetch();
    void filtered.refetch();
    void students.refetch();
  };

  return (
    <Screen
      title="Allocation"
      subtitle={tab === 'awaiting' ? `${waiting.length} students awaiting a teacher` : `${filtered.data?.totalDocs ?? 0} allocations`}
      onBack={() => router.back()}
      refreshing={all.isRefetching || filtered.isRefetching}
      onRefresh={refetch}
    >
      <Chips
        options={[{ label: `Awaiting (${busy ? '…' : waiting.length})`, value: 'awaiting' }, { label: 'Allocated', value: 'allocated' }]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'awaiting'
        ? (
            <>
              <SearchBar placeholder="Search student name or phone" value={search} onChangeText={setSearch} />
              <QueryState
                isLoading={busy}
                error={students.isError ? getErrorMessage(students.error) : null}
                onRetry={refetch}
                isEmpty={waiting.length === 0}
                emptyTitle="Everyone is allocated"
                emptyMessage="Students without a live teacher will appear here."
              >
                {waiting.map(s => (
                  <Card key={s.id} onPress={() => router.push(`/admin/student/${s.id}` as any)}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontWeight: '700', color: COLORS.text, flex: 1 }}>{s.name}</Text>
                      <Text style={{ fontSize: 12, color: COLORS.navy, fontWeight: '700' }}>Allocate ›</Text>
                    </View>
                    <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 3 }}>{[s.studentClass, (s.subjects ?? []).join(', ')].filter(Boolean).join(' • ')}</Text>
                    <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>{[s.phoneNumber, s.locality].filter(Boolean).join(' • ')}</Text>
                  </Card>
                ))}
              </QueryState>
            </>
          )
        : (
            <>
              <Chips options={STATUS_OPTIONS} value={status} onChange={setStatus} />
              <QueryState
                isLoading={busy}
                error={filtered.isError ? getErrorMessage(filtered.error) : null}
                onRetry={() => filtered.refetch()}
                isEmpty={docs.length === 0}
                emptyTitle="No allocations"
                emptyMessage="Allocate a matching teacher from the Awaiting tab."
              >
                {docs.map(a => <AllocationRow key={a.id} item={a} />)}
              </QueryState>
            </>
          )}
    </Screen>
  );
}

function AllocationRow({ item }: { item: Allocation }) {
  const { can } = usePermissions();
  const mutation = useAdminAllocationStatus();
  const next = can('allocation', 'write') ? (NEXT[item.status] ?? []) : [];

  const change = (to: string) => {
    const run = () =>
      mutation.mutate(
        { id: item.id, status: to },
        {
          onSuccess: () => showMessage({ message: `Marked ${prettify(to)}`, type: 'success' }),
          onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
        },
      );
    if (to === 'cancelled') {
      Alert.alert('Cancel allocation', 'This cannot be undone.', [
        { text: 'Keep', style: 'cancel' },
        { text: 'Cancel allocation', style: 'destructive', onPress: run },
      ]);
    }
    else {
      run();
    }
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: COLORS.text }}>{item.student?.name ?? 'Student'}</Text>
          <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>
            {`${item.teacher?.name ?? 'Teacher'} • ${item.subject}`}
          </Text>
          <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>{formatDate(item.allocatedAt ?? item.createdAt)}</Text>
        </View>
        <StatusBadge status={item.status} />
      </View>
      {next.length > 0
        ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {next.map(to => (
                <Button
                  key={to}
                  label={to === 'cancelled' ? 'Cancel' : `Mark ${prettify(to)}`}
                  variant={to === 'cancelled' ? 'dangerOutline' : 'primary'}
                  onPress={() => change(to)}
                  loading={mutation.isPending}
                  style={{ flex: 1 }}
                />
              ))}
            </View>
          )
        : null}
    </Card>
  );
}
