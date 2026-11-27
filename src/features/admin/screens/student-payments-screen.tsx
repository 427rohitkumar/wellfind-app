import { useRouter } from 'expo-router';
import * as React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, COLORS, QueryState, Screen, SectionTitle, StatCard, StatusBadge } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { inr, useFinanceSummary, usePaymentStats } from '../payments-api';
import { PaymentLedger } from '../payments-ui';

/** What families pay: the monthly fee agreed at allocation, plus any online tuition payment received. */
export function StudentPaymentsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const stats = usePaymentStats();
  const fin = useFinanceSummary();
  const tuition = stats.data?.byCategory.find(c => c.key === 'tuition_fee');
  const f = fin.data?.totals;
  const rows = fin.data?.allocations ?? [];

  return (
    <Screen
      title="Student Payments"
      subtitle="Tuition fees from families"
      onBack={() => router.back()}
      refreshing={fin.isRefetching}
      onRefresh={() => {
        void fin.refetch();
        void stats.refetch();
      }}
      bottomInset={insets.bottom + 40}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 10 }}>
        <StatCard label="Collected online" value={inr(tuition?.collected ?? 0)} tone="ok" helper={`${tuition?.paidCount ?? 0} payments`} />
        <StatCard label="Expected monthly fees" value={inr(f?.expectedMonthlyFees ?? 0)} tone="info" helper={`${inr(f?.expectedCommission ?? 0)} commission`} />
        <StatCard label="Live allocations" value={f?.liveAllocations ?? 0} helper={f?.withoutTerms ? `${f.withoutTerms} without fee terms` : 'All priced'} />
      </ScrollView>

      <SectionTitle>Monthly fees by student</SectionTitle>
      <QueryState isLoading={fin.isLoading} error={fin.isError ? getErrorMessage(fin.error) : null} onRetry={() => fin.refetch()} isEmpty={rows.length === 0} emptyTitle="No live allocations" emptyMessage="Fees appear once a teacher is allocated with fee terms.">
        {rows.map(r => (
          <Card key={r.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: COLORS.text }}>{r.studentName}</Text>
                <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>{[r.studentClass, r.subject, r.teacherName].filter(Boolean).join(' • ')}</Text>
              </View>
              <StatusBadge status={r.status} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
              <Text style={{ fontSize: 12, color: COLORS.muted }}>
                Fee
                {' '}
                <Text style={{ fontWeight: '800', color: COLORS.text }}>{inr(r.monthlyFee)}</Text>
              </Text>
              <Text style={{ fontSize: 12, color: COLORS.muted }}>
                Commission
                {' '}
                <Text style={{ fontWeight: '700', color: COLORS.text }}>
                  {inr(r.commissionAmount)}
                  {r.commissionPercent != null ? ` (${r.commissionPercent}%)` : ''}
                </Text>
              </Text>
              <Text style={{ fontSize: 12, color: COLORS.muted }}>
                Payout
                {' '}
                <Text style={{ fontWeight: '700', color: COLORS.text }}>{inr(r.teacherPayout)}</Text>
              </Text>
            </View>
          </Card>
        ))}
      </QueryState>

      <PaymentLedger category="tuition_fee" title="Tuition fee payments" emptyMessage="Online tuition payments will appear here." />
    </Screen>
  );
}
