import * as React from 'react';
import { Text, View } from 'react-native';

import { Badge, Card, Chips, COLORS, formatDateTime, prettify, QueryState, SectionTitle } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { inr, usePayments } from './payments-api';

const PAY_TONE = { paid: 'ok', created: 'warn', failed: 'danger', refunded: 'info' } as const;
const STATUS = [
  { label: 'All', value: 'all' },
  { label: 'Paid', value: 'paid' },
  { label: 'Pending', value: 'created' },
  { label: 'Failed', value: 'failed' },
];

/** Online payments for one category (or all). */
export function PaymentLedger({ category, title, emptyMessage }: { category?: string; title: string; emptyMessage: string }) {
  const [status, setStatus] = React.useState('all');
  const q = usePayments({ category, status });
  const docs = q.data?.docs ?? [];
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <Chips options={STATUS} value={status} onChange={setStatus} />
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={docs.length === 0} emptyTitle="No payments" emptyMessage={emptyMessage}>
        {docs.map(p => (
          <Card key={p.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontWeight: '700', color: COLORS.text, flex: 1 }} numberOfLines={1}>{p.payerName || p.payerEmail || 'Payer'}</Text>
              <Text style={{ fontWeight: '800', color: COLORS.text }}>{inr(p.amount)}</Text>
            </View>
            <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 3 }}>{[prettify(p.category), p.method ? prettify(p.method) : null, formatDateTime(p.paidAt ?? p.createdAt)].filter(Boolean).join(' • ')}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
              <Badge label={p.status === 'created' ? 'Pending' : prettify(p.status)} tone={PAY_TONE[p.status] ?? 'muted'} />
              {p.mode === 'test' ? <Badge label="Test" tone="muted" /> : null}
            </View>
            {p.failureReason ? <Text style={{ fontSize: 11, color: COLORS.danger, marginTop: 4 }}>{p.failureReason}</Text> : null}
          </Card>
        ))}
      </QueryState>
    </>
  );
}
