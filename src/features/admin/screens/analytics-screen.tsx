import { useRouter } from 'expo-router';
import * as React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, Chips, COLORS, InfoRow, QueryState, Screen, SectionTitle, StatCard } from '@/components/wf';
import { BarChart, DonutChart, TrendAreaChart } from '@/components/wf/charts';
import { getErrorMessage } from '@/lib/api/client';
import { useAnalytics } from '../misc-api';

const PERIODS = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: '7d' },
  { label: '28 days', value: '28d' },
  { label: '90 days', value: '90d' },
  { label: 'This month', value: 'month' },
  { label: 'This year', value: 'year' },
];
const PALETTE = ['#0D9488', '#0284C7', '#D97706', '#16A34A', '#94A3B8', '#7C3AED', '#DB2777'];

const KPIS: [string, string][] = [
  ['users', 'Total users'],
  ['newUsers', 'New users'],
  ['sessions', 'Sessions'],
  ['views', 'Views'],
  ['engagementRate', 'Engagement rate'],
  ['events', 'Events'],
];

const fmt = (key: string, v: number) => (key === 'engagementRate' ? `${Math.round(v * 10) / 10}%` : v.toLocaleString('en-IN'));
const change = (c: number) => `${c >= 0 ? '↑' : '↓'} ${Math.abs(c)}% vs previous`;

/** Real Google Analytics 4 numbers (zeros while the property has no data). */
export function AnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [period, setPeriod] = React.useState('28d');
  const q = useAnalytics(period);
  const d = q.data;

  const channels = (d?.channels ?? []).map((c, i) => ({ label: c.channel, value: c.sessions, color: PALETTE[i % PALETTE.length] }));
  const devices = (d?.devices ?? []).map((x, i) => ({ label: x.label, value: x.value, color: PALETTE[i % PALETTE.length] }));
  const trend = (d?.trend ?? []).map(t => ({ label: t.date, value: t.sessions }));

  return (
    <Screen
      title="Google Analytics"
      subtitle="Website traffic and behaviour"
      onBack={() => router.back()}
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
      bottomInset={insets.bottom + 40}
    >
      <Chips options={PERIODS} value={period} onChange={setPeriod} />
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()}>
        <SectionTitle>Audience &amp; traffic</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          {KPIS.map(([key, label]) => (
            <StatCard key={key} label={label} value={fmt(key, d?.kpis?.[key]?.value ?? 0)} tone="info" helper={change(d?.kpis?.[key]?.change ?? 0)} />
          ))}
        </View>

        <SectionTitle>Sessions over time</SectionTitle>
        <Card><TrendAreaChart points={trend} /></Card>

        <SectionTitle>Sessions by channel</SectionTitle>
        <Card>{channels.some(c => c.value > 0) ? <BarChart items={channels} maxBars={7} /> : <Text style={{ color: COLORS.muted }}>No traffic recorded yet.</Text>}</Card>

        <SectionTitle>Devices</SectionTitle>
        <Card>{devices.some(c => c.value > 0) ? <DonutChart segments={devices} centerLabel="Users" centerValue="100%" /> : <Text style={{ color: COLORS.muted }}>No device data yet.</Text>}</Card>

        <SectionTitle>Top pages</SectionTitle>
        <Card>
          {(d?.landingPages ?? []).length === 0
            ? <Text style={{ color: COLORS.muted }}>No page views yet.</Text>
            : d!.landingPages.slice(0, 8).map(p => (
                <InfoRow key={p.path} label={p.path} value={`${p.views.toLocaleString('en-IN')} views`} />
              ))}
        </Card>

        <SectionTitle>Top events</SectionTitle>
        <Card>
          {(d?.topEvents ?? []).map(e => <InfoRow key={e.name} label={`${e.name}${e.keyEvent ? ' ★' : ''}`} value={e.count.toLocaleString('en-IN')} />)}
        </Card>
      </QueryState>
    </Screen>
  );
}
