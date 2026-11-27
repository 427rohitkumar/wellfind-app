import { useRouter } from 'expo-router';
import * as React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Card, COLORS, InfoRow, QueryState, Screen, SectionTitle, StatCard } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { inr, useFinanceSummary, usePaymentStats } from '../payments-api';
import { PaymentLedger } from '../payments-ui';

/** Billing & reports: what was collected, by category and month, plus monthly allocation economics. */
export function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const stats = usePaymentStats();
  const fin = useFinanceSummary();
  const t = stats.data?.totals;
  const f = fin.data?.totals;
  const months = stats.data?.months ?? [];
  const max = Math.max(1, ...months.map(m => m.total));

  return (
    <Screen
      title="Billing & Reports"
      subtitle="Collections, allocation economics and payments"
      onBack={() => router.back()}
      refreshing={stats.isRefetching}
      onRefresh={() => {
        void stats.refetch();
        void fin.refetch();
      }}
      bottomInset={insets.bottom + 40}
    >
      <QueryState isLoading={stats.isLoading} error={stats.isError ? getErrorMessage(stats.error) : null} onRetry={() => stats.refetch()}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 10 }}>
          <StatCard label="Total collected" value={inr(t?.collected ?? 0)} tone="ok" helper={`${inr(t?.collectedToday ?? 0)} today`} />
          <StatCard label="Last 30 days" value={inr(t?.collected30d ?? 0)} helper={`${inr(t?.collected7d ?? 0)} in 7 days`} />
          <StatCard label="Successful" value={t?.paidCount ?? 0} tone="info" helper={t?.successRate != null ? `${t.successRate}% success` : 'No attempts yet'} />
          <StatCard label="Pending / failed" value={`${t?.pendingCount ?? 0} / ${t?.failedCount ?? 0}`} tone="warn" />
        </ScrollView>

        <SectionTitle>By category</SectionTitle>
        <Card>
          {(stats.data?.byCategory ?? []).map(c => (
            <View key={c.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: COLORS.text }}>{c.label}</Text>
                <Text style={{ fontSize: 11, color: COLORS.muted }}>
                  {c.paidCount}
                  {' '}
                  paid ·
                  {' '}
                  {c.pendingCount}
                  {' '}
                  pending ·
                  {' '}
                  {c.failedCount}
                  {' '}
                  failed
                </Text>
              </View>
              <Text style={{ fontWeight: '800', color: COLORS.text }}>{inr(c.collected)}</Text>
            </View>
          ))}
        </Card>

        <SectionTitle>Collected per month</SectionTitle>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
            {months.map(m => (
              <View key={m.month} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                <View style={{ width: '70%', height: `${Math.max(m.total ? 6 : 0, (m.total / max) * 100)}%`, backgroundColor: COLORS.tealLight, borderRadius: 6 }} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            {months.map(m => (
              <View key={m.month} style={{ flex: 1, alignItems: 'center' }}>
                <Text style={{ fontSize: 10, color: COLORS.muted }}>{m.label}</Text>
                <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.text }}>{m.total ? inr(m.total) : '—'}</Text>
              </View>
            ))}
          </View>
        </Card>

        <SectionTitle>Monthly allocation economics</SectionTitle>
        <Card>
          <InfoRow label="Live allocations" value={f?.liveAllocations} />
          <InfoRow label="Expected monthly fees" value={inr(f?.expectedMonthlyFees ?? 0)} />
          <InfoRow label="Wellfind commission" value={inr(f?.expectedCommission ?? 0)} />
          <InfoRow label="Teacher payouts due" value={inr(f?.expectedTeacherPayouts ?? 0)} />
          {t?.testCount ? <View style={{ marginTop: 6 }}><Badge label={`${t.testCount} test payments included`} tone="muted" /></View> : null}
        </Card>

        <PaymentLedger title="All payments" emptyMessage="No payments recorded yet." />
      </QueryState>
    </Screen>
  );
}
