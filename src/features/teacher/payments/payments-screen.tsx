import * as React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Card, Chips, COLORS, formatDate, InfoRow, QueryState, Screen, SectionTitle, StatCard, StatusBadge } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { inr, useMyPayouts, useTeacherMe } from '../teaching-api';

function monthLabel(m: string) {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/** Fees & History: the registration fee, and what Wellfind has paid per student, per month. */
export function PaymentsScreen() {
  const insets = useSafeAreaInsets();
  const me = useTeacherMe();
  const q = useMyPayouts();
  const [year, setYear] = React.useState('all');
  const [state, setState] = React.useState('all');
  const fee = me.data?.registrationFee;
  const rows = q.data?.rows ?? [];
  const totals = q.data?.totals;
  const years = [...new Set(rows.map(r => r.month.slice(0, 4)))].sort().reverse();
  const shown = rows.filter(r => (year === 'all' || r.month.startsWith(year)) && (state === 'all' || r.status === state));

  return (
    <Screen
      title="Fees & History"
      subtitle="Registration fee and monthly payments"
      refreshing={q.isRefetching}
      onRefresh={() => {
        void q.refetch();
        void me.refetch();
      }}
      bottomInset={insets.bottom + 70}
    >
      <SectionTitle>Registration fee</SectionTitle>
      <Card>
        {fee
          ? (
              <>
                <View style={{ marginBottom: 6 }}><StatusBadge status={fee.status} /></View>
                <InfoRow label="Amount" value={inr(fee.amount)} />
                <InfoRow label="Validity" value={fee.year ? `Academic year ${fee.year}` : null} />
                <InfoRow label="Paid on" value={fee.paymentDate && fee.paymentDate !== 'Pending' ? formatDate(fee.paymentDate) : fee.paymentDate} />
                <InfoRow label="Reference" value={fee.transactionRef && fee.transactionRef !== 'None' ? fee.transactionRef : null} />
                {fee.status === 'pending' ? <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 6 }}>Your registration fee is pending. Pay it from the Wellfind website (Application Status).</Text> : null}
              </>
            )
          : <Text style={{ color: COLORS.muted }}>{me.isLoading ? 'Loading…' : 'No registration fee record found.'}</Text>}
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 10 }}>
        <StatCard label="Total received" value={inr(totals?.received ?? 0)} tone="ok" helper={`${totals?.paidCount ?? 0} payments`} />
        <StatCard label="Yet to receive" value={inr(totals?.pending ?? 0)} tone="warn" helper={`${totals?.pendingCount ?? 0} months pending`} />
        <StatCard label="Students paid for" value={new Set(rows.map(r => r.studentName)).size} tone="info" />
      </ScrollView>

      <SectionTitle>Payment history</SectionTitle>
      <Chips options={[{ label: 'All years', value: 'all' }, ...years.map(y => ({ label: y, value: y }))]} value={year} onChange={setYear} />
      <Chips options={[{ label: 'Paid & pending', value: 'all' }, { label: 'Paid', value: 'paid' }, { label: 'Pending', value: 'pending' }]} value={state} onChange={setState} />
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={shown.length === 0} emptyTitle="No payments" emptyMessage={rows.length === 0 ? 'A row appears for every month you teach a student.' : 'Nothing matches these filters.'}>
        {shown.map(r => (
          <Card key={`${r.allocationId}-${r.month}`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: COLORS.text }}>{monthLabel(r.month)}</Text>
                <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>{[r.studentName, r.subject].filter(Boolean).join(' • ')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ fontWeight: '800', color: COLORS.text }}>{inr(r.status === 'paid' ? r.amount : r.due)}</Text>
                <Badge label={r.status === 'paid' ? 'Paid' : 'Pending'} tone={r.status === 'paid' ? 'ok' : 'warn'} />
              </View>
            </View>
            {r.status === 'paid' ? <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: 6 }}>{`Paid ${formatDate(r.paidAt)}${r.reference ? ` · ${r.reference}` : ''}`}</Text> : null}
          </Card>
        ))}
      </QueryState>
    </Screen>
  );
}
