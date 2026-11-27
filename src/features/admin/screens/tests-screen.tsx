import { useRouter } from 'expo-router';
import * as React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Card, Chips, COLORS, formatDateTime, prettify, QueryState, Screen, SearchBar, StatCard, useDebounced } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { useTests } from '../tests-api';

export const TEST_TONE: Record<string, 'ok' | 'warn' | 'danger' | 'info' | 'muted'> = {
  requested: 'warn',
  scheduled: 'info',
  conducted: 'info',
  report_ready: 'ok',
  cancelled: 'muted',
};
export const PAY_TONE: Record<string, 'ok' | 'warn' | 'info'> = { pending: 'warn', paid: 'ok', waived: 'info' };

const STATUS = [
  { label: 'All', value: 'all' },
  { label: 'Requested', value: 'requested' },
  { label: 'Scheduled', value: 'scheduled' },
  { label: 'Conducted', value: 'conducted' },
  { label: 'Report ready', value: 'report_ready' },
  { label: 'Cancelled', value: 'cancelled' },
];
const MODE = [
  { label: 'Any mode', value: 'all' },
  { label: 'Physical', value: 'physical' },
  { label: 'Digital', value: 'digital' },
];
const PAYMENT = [
  { label: 'Any payment', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Waived', value: 'waived' },
];

export function TestsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [status, setStatus] = React.useState('all');
  const [mode, setMode] = React.useState('all');
  const [payment, setPayment] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const q = useTests({ status, mode, payment, search: useDebounced(search.trim()) });
  const docs = q.data?.docs ?? [];
  const c = q.data?.counts;

  return (
    <Screen
      title="Tests"
      subtitle={q.data ? `${q.data.totalDocs} tests · Physical ₹${q.data.fees.physical} · Digital ₹${q.data.fees.digital}` : 'Aptitude & academic tests'}
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
      bottomInset={insets.bottom + 70}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 10 }}>
        <StatCard label="Requested" value={c?.requested ?? 0} />
        <StatCard label="Awaiting payment" value={c?.awaitingPayment ?? 0} />
        <StatCard label="Scheduled" value={c?.scheduled ?? 0} />
        <StatCard label="Conducted" value={c?.conducted ?? 0} />
        <StatCard label="Reports ready" value={c?.reportReady ?? 0} />
      </ScrollView>
      <SearchBar placeholder="Search student name or phone" value={search} onChangeText={setSearch} />
      <Chips options={STATUS} value={status} onChange={setStatus} />
      <Chips options={MODE} value={mode} onChange={setMode} />
      <Chips options={PAYMENT} value={payment} onChange={setPayment} />
      <QueryState
        isLoading={q.isLoading}
        error={q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => q.refetch()}
        isEmpty={docs.length === 0}
        emptyTitle="No tests found"
        emptyMessage="Request a test from a student enquiry to see it here."
      >
        {docs.map(t => (
          <Card key={t.id} onPress={() => router.push(`/admin/test/${t.id}` as any)}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: COLORS.text, flex: 1 }} numberOfLines={1}>{t.student?.name ?? 'Student'}</Text>
              <Badge label={prettify(t.status)} tone={TEST_TONE[t.status] ?? 'muted'} />
            </View>
            <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 4 }}>
              {[t.student?.studentClass, t.student?.phoneNumber].filter(Boolean).join(' • ')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Badge label={`${t.mode === 'physical' ? 'Physical' : 'Digital'} · ₹${t.fee}`} tone="muted" />
              <Badge label={`Payment ${t.payment.status}`} tone={PAY_TONE[t.payment.status] ?? 'muted'} />
              {t.scheduledAt ? <Text style={{ fontSize: 11, color: COLORS.muted }}>{formatDateTime(t.scheduledAt)}</Text> : null}
            </View>
          </Card>
        ))}
      </QueryState>
    </Screen>
  );
}
