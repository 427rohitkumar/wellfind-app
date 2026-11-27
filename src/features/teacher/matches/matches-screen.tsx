import { useRouter } from 'expo-router';
import * as React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Card, COLORS, formatDate, QueryState, Screen, SectionTitle, StatCard } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { useMyAllocations } from '../api';

const OUTCOME: Record<string, [string, 'ok' | 'warn' | 'info' | 'danger' | 'muted']> = {
  assigned: ['Waiting for your reply', 'warn'],
  accepted: ['Teaching', 'ok'],
  active: ['Teaching', 'ok'],
  completed: ['Completed', 'info'],
  cancelled: ['De-allocated', 'danger'],
  rejected: ['You rejected', 'muted'],
};
const EVENT: Record<string, string> = {
  accepted: 'You accepted the student',
  active: 'Teaching started',
  completed: 'Teaching completed',
  cancelled: 'Student de-allocated by Wellfind',
  rejected: 'You rejected the allocation',
};

function duration(from?: string, to: Date | string = new Date()) {
  const a = new Date(from ?? '');
  const b = new Date(to);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()))
    return '—';
  const days = Math.max(0, Math.floor((b.getTime() - a.getTime()) / 86400000));
  if (days < 30)
    return `${days} day${days === 1 ? '' : 's'}`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months} month${months === 1 ? '' : 's'}` : `${(days / 365).toFixed(1)} years`;
}

/** Allocation History: when each student came, and when they left and why. */
export function MatchesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useMyAllocations();
  const rows = q.data?.docs ?? [];
  const count = (...s: string[]) => rows.filter(a => s.includes(a.status)).length;

  const events = rows
    .flatMap(a => [
      { at: a.allocatedAt, text: 'Student allocated to you', reason: null as string | null, a },
      ...(a.statusHistory ?? [])
        .map((h: any) => ({ at: h.changedAt, text: EVENT[h.toStatus ?? h.status], reason: h.reason ?? null, a }))
        .filter(e => e.text),
    ])
    .filter(e => e.at)
    .sort((x, y) => new Date(y.at as string).getTime() - new Date(x.at as string).getTime());

  const ended = (a: (typeof rows)[number]) => {
    if (!['completed', 'rejected', 'cancelled'].includes(a.status))
      return null;
    const h = a.statusHistory ?? [];
    return h[h.length - 1]?.changedAt ?? a.updatedAt ?? null;
  };

  return (
    <Screen title="Allocation History" subtitle="Every student ever allocated to you" refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottomInset={insets.bottom + 70}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 10 }}>
        <StatCard label="Ever allocated" value={rows.length} tone="info" />
        <StatCard label="Teaching now" value={count('assigned', 'accepted', 'active')} tone="ok" />
        <StatCard label="Completed" value={count('completed')} tone="muted" />
        <StatCard label="Ended early" value={count('cancelled', 'rejected')} tone="warn" />
      </ScrollView>
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={rows.length === 0} emptyTitle="No allocation history yet">
        <SectionTitle>All allocations</SectionTitle>
        {rows.map((a) => {
          const end = ended(a);
          const [text, tone] = OUTCOME[a.status] ?? [a.status, 'muted'];
          return (
            <Card key={a.id} onPress={() => router.push(`/teacher-student/${a.id}` as any)}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: COLORS.text }}>{a.student?.name}</Text>
                  <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>{[a.student?.studentClass, a.subject].filter(Boolean).join(' • ')}</Text>
                </View>
                <Badge label={text} tone={tone} />
              </View>
              <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: 6 }}>
                {`${formatDate(a.allocatedAt)} → ${end ? formatDate(end) : 'Ongoing'} · ${duration(a.allocatedAt, end ?? new Date())}`}
              </Text>
            </Card>
          );
        })}
        <SectionTitle>Timeline</SectionTitle>
        <Card>
          {events.map((e, i) => (
            <View key={`${e.a.id}-${i}`} style={{ paddingVertical: 6 }}>
              <Text style={{ fontWeight: '700', color: COLORS.text, fontSize: 13 }}>{e.text}</Text>
              <Text style={{ fontSize: 11, color: COLORS.muted }}>{`${e.a.student?.name} · ${e.a.subject} · ${formatDate(e.at)}`}</Text>
              {e.reason ? <Text style={{ fontSize: 11, color: COLORS.muted, fontStyle: 'italic' }}>{e.reason}</Text> : null}
            </View>
          ))}
        </Card>
        <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: 8 }}>De-allocated means Wellfind ended the allocation. Completed means the teaching finished normally.</Text>
      </QueryState>
    </Screen>
  );
}
