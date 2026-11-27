import type { PayoutRow } from '../payments-api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Alert, Modal, ScrollView, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Button, Card, Chips, COLORS, Field, formatDate, QueryState, Screen, SectionTitle, StatCard } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { usePermissions } from '@/lib/hooks/use-permissions';
import { inr, useFinanceSummary, usePaymentStats, usePayouts, useRecordPayout, useUndoPayout } from '../payments-api';
import { PaymentLedger } from '../payments-ui';

const thisMonth = () => new Date().toISOString().slice(0, 7);
function shiftMonth(m: string, by: number) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}
const TABS = [
  { label: 'Registration fees', value: 'registration' },
  { label: 'Teacher payouts', value: 'payouts' },
];
const STATES = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
];

export function TeacherPaymentsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [tab, setTab] = React.useState('registration');
  const stats = usePaymentStats();
  const fin = useFinanceSummary();
  const reg = stats.data?.byCategory.find(c => c.key === 'teacher_registration');
  const f = fin.data?.totals;

  return (
    <Screen
      title="Teacher Payments"
      subtitle="Registration fees and monthly payouts"
      onBack={() => router.back()}
      refreshing={fin.isRefetching}
      onRefresh={() => {
        void fin.refetch();
        void stats.refetch();
      }}
      bottomInset={insets.bottom + 40}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 10 }}>
        <StatCard label="Registration collected" value={inr(reg?.collected ?? 0)} tone="ok" helper={`${reg?.paidCount ?? 0} payments`} />
        <StatCard label="Payouts due / month" value={inr(f?.expectedTeacherPayouts ?? 0)} tone="info" helper={`${inr(f?.expectedCommission ?? 0)} commission`} />
        <StatCard label="Teachers with students" value={fin.data?.teachers.length ?? 0} />
      </ScrollView>
      <Chips options={TABS} value={tab} onChange={setTab} />
      {tab === 'registration'
        ? <PaymentLedger category="teacher_registration" title="Registration fee payments" emptyMessage="They appear here as soon as a teacher pays." />
        : <PayoutLedger />}
    </Screen>
  );
}

function PayoutLedger() {
  const { can } = usePermissions();
  const [month, setMonth] = React.useState(thisMonth());
  const [state, setState] = React.useState('all');
  const [pay, setPay] = React.useState<PayoutRow | null>(null);
  const q = usePayouts(month);
  const undo = useUndoPayout();
  const rows = (q.data?.rows ?? []).filter(r => state === 'all' || r.status === state);
  const t = q.data?.totals;

  const confirmUndo = (r: PayoutRow) => {
    const run = () => undo.mutate(r.payoutId as number, {
      onSuccess: () => showMessage({ message: 'Payment mark removed', type: 'success' }),
      onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
    });
    Alert.alert('Undo payment', `Remove the "paid" mark for ${r.studentName}?`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Undo', style: 'destructive', onPress: run },
    ]);
  };

  return (
    <>
      <SectionTitle>Monthly payouts to teachers</SectionTitle>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button label="‹" variant="outline" onPress={() => setMonth(m => shiftMonth(m, -1))} style={{ width: 52 }} />
          <Text style={{ fontWeight: '800', color: COLORS.text, fontSize: 16 }}>{month}</Text>
          <Button label="›" variant="outline" onPress={() => setMonth(m => shiftMonth(m, 1))} style={{ width: 52 }} />
        </View>
        {t
          ? (
              <Text style={{ textAlign: 'center', color: COLORS.muted, fontSize: 12, marginTop: 8 }}>
                {inr(t.received)}
                {' '}
                paid ·
                {' '}
                {inr(t.pending)}
                {' '}
                still to pay
              </Text>
            )
          : null}
      </Card>
      <Chips options={STATES} value={state} onChange={setState} />
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={rows.length === 0} emptyTitle="Nothing for this month" emptyMessage="No teaching recorded for this month.">
        {rows.map(r => (
          <Card key={`${r.allocationId}-${r.month}`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: COLORS.text }}>{r.teacherName}</Text>
                <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>{[r.studentName, r.subject].filter(Boolean).join(' • ')}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ fontWeight: '800', color: COLORS.text }}>{inr(r.status === 'paid' ? r.amount : r.due)}</Text>
                <Badge label={r.status === 'paid' ? 'Paid' : 'Pending'} tone={r.status === 'paid' ? 'ok' : 'warn'} />
              </View>
            </View>
            {r.status === 'paid'
              ? (
                  <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: 6 }}>
                    Paid
                    {formatDate(r.paidAt)}
                    {r.reference ? ` · ${r.reference}` : ''}
                  </Text>
                )
              : null}
            {can('payments', 'write') && (
              <Button
                label={r.status === 'pending' ? 'Mark paid' : 'Undo'}
                variant={r.status === 'pending' ? 'primary' : 'outline'}
                onPress={() => (r.status === 'pending' ? setPay(r) : confirmUndo(r))}
                style={{ marginTop: 10 }}
              />
            )}
          </Card>
        ))}
      </QueryState>
      {pay ? <MarkPaidSheet row={pay} onClose={() => setPay(null)} /> : null}
    </>
  );
}

function MarkPaidSheet({ row, onClose }: { row: PayoutRow; onClose: () => void }) {
  const record = useRecordPayout();
  const [amount, setAmount] = React.useState(String(row.due ?? ''));
  const [paidAt, setPaidAt] = React.useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = React.useState('');

  const submit = () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n < 0 || Number.isNaN(Date.parse(paidAt))) {
      showMessage({ message: 'Enter a valid amount and date (YYYY-MM-DD).', type: 'warning' });
      return;
    }
    record.mutate(
      { allocationId: row.allocationId, month: row.month, amount: n, paidAt, ...(reference ? { reference } : {}) },
      {
        onSuccess: () => {
          showMessage({ message: 'Payment recorded', type: 'success' });
          onClose();
        },
        onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
      },
    );
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 32 }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: COLORS.text }}>Mark as paid</Text>
          <Text style={{ color: COLORS.muted, fontSize: 12, marginBottom: 12 }}>
            {row.teacherName}
            {' '}
            ·
            {' '}
            {row.studentName}
            {' '}
            ·
            {' '}
            {row.month}
          </Text>
          <Field label="Amount paid (₹)" keyboardType="numeric" value={amount} onChangeText={setAmount} />
          <Field label="Paid on (YYYY-MM-DD)" value={paidAt} onChangeText={setPaidAt} />
          <Field label="Reference (optional)" value={reference} onChangeText={setReference} placeholder="UPI / bank transaction id" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
            <Button label="Save" onPress={submit} loading={record.isPending} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
