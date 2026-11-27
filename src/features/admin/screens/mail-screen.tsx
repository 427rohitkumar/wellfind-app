import { useRouter } from 'expo-router';
import * as React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Card, Chips, COLORS, formatDateTime, prettify, QueryState, Screen, SearchBar, useDebounced } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { useMailLogs } from '../misc-api';

const STATUS = [
  { label: 'All', value: 'all' },
  { label: 'Sent', value: 'sent' },
  { label: 'Queued', value: 'queued' },
  { label: 'Failed', value: 'failed' },
  { label: 'Skipped', value: 'skipped' },
];
const TONE = { sent: 'ok', queued: 'info', failed: 'danger', skipped: 'muted' } as const;

/** Email delivery log. */
export function MailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [status, setStatus] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const q = useMailLogs({ status, search: useDebounced(search.trim()) });
  const docs = q.data?.docs ?? [];

  return (
    <Screen title="Mail" subtitle={`${q.data?.totalDocs ?? 0} emails`} onBack={() => router.back()} refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottomInset={insets.bottom + 40}>
      <SearchBar placeholder="Search recipient or subject" value={search} onChangeText={setSearch} />
      <Chips options={STATUS} value={status} onChange={setStatus} />
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={docs.length === 0} emptyTitle="No emails" emptyMessage="Sent and queued emails will appear here.">
        {docs.map(m => (
          <Card key={m.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontWeight: '700', color: COLORS.text, flex: 1 }} numberOfLines={1}>{m.subject}</Text>
              <Badge label={prettify(m.status)} tone={TONE[m.status] ?? 'muted'} />
            </View>
            <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 3 }}>
              {m.recipientName ? `${m.recipientName} · ` : ''}
              {m.recipient}
            </Text>
            <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: 2 }}>
              {prettify(m.template)}
              {' '}
              ·
              {' '}
              {formatDateTime(m.sentAt ?? m.createdAt)}
              {m.attempts > 1 ? ` · ${m.attempts} attempts` : ''}
            </Text>
            {m.error ? <Text style={{ fontSize: 11, color: COLORS.danger, marginTop: 4 }}>{m.error}</Text> : null}
          </Card>
        ))}
      </QueryState>
    </Screen>
  );
}
