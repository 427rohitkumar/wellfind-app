import type { EntryTest } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Linking, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Button, Card, COLORS, formatDateTime, InfoRow, QueryState, Screen } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { ENTRY_TEST_STATUS, ENTRY_TEST_TONE, useMyTests } from './api';

const actionLabel = (t: EntryTest) => (!t.canEnterResult ? 'View result' : t.report ? 'Continue result' : 'Enter result');

function TestCard({ test }: { test: EntryTest }) {
  const router = useRouter();
  const s = test.student;
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <Text style={{ fontWeight: '700', color: COLORS.text, flex: 1 }}>{s?.name ?? 'Student'}</Text>
        <Badge label={ENTRY_TEST_STATUS[test.status]} tone={ENTRY_TEST_TONE[test.status]} />
      </View>
      <InfoRow label="Class" value={s ? [s.studentClass, s.subjects.join(', ')].filter(Boolean).join(' · ') : null} />
      <InfoRow label="When" value={formatDateTime(test.scheduledAt)} />
      <InfoRow label="Mode" value={test.mode === 'digital' ? 'Online' : 'Offline visit'} />
      {test.mode !== 'digital' && <InfoRow label="Address" value={test.venue ?? s?.locality} />}
      {test.schedulingNote ? <InfoRow label="Note" value={test.schedulingNote} /> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {s?.phoneNumber ? <Button label="Call" variant="outline" style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${s.phoneNumber}`)} /> : null}
        <Button label={actionLabel(test)} variant={test.canEnterResult ? 'primary' : 'outline'} style={{ flex: 2 }} onPress={() => router.push(`/entry-test/${test.id}` as any)} />
      </View>
    </Card>
  );
}

/** Entry (capability) tests allocated to this teacher. */
export function EntryTestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const q = useMyTests();
  const docs = q.data?.docs ?? [];

  return (
    <Screen title="Entry Tests" subtitle="Take the online or offline test, then enter the result" onBack={() => router.back()} refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottomInset={insets.bottom + 30}>
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={docs.length === 0} emptyTitle="No tests yet" emptyMessage="Tests allocated to you will appear here.">
        {docs.map(t => <TestCard key={t.id} test={t} />)}
      </QueryState>
    </Screen>
  );
}
