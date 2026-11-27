import { useRouter } from 'expo-router';
import * as React from 'react';
import { Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Badge, Button, Card, Chips, COLORS, prettify, SectionTitle } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { usePermissions } from '@/lib/hooks/use-permissions';
import { PAY_TONE, TEST_TONE } from './screens/tests-screen';
import { useEnquiryTests, useRequestTest } from './tests-api';

const MODES = [
  { label: 'Physical · ₹99', value: 'physical' },
  { label: 'Digital · ₹49', value: 'digital' },
];

/** Tests for one student enquiry, with a "request a test" action. */
export function EnquiryTestsCard({ enquiryId, enquiryStatus }: { enquiryId: number; enquiryStatus: string }) {
  const router = useRouter();
  const { can } = usePermissions();
  const q = useEnquiryTests(enquiryId);
  const request = useRequestTest();
  const [mode, setMode] = React.useState<'physical' | 'digital'>('physical');

  if (!can('tests'))
    return null;
  const tests = q.data ?? [];
  const open = tests.some(t => t.status !== 'cancelled');
  const eligible = ['in_progress', 'test'].includes(enquiryStatus);

  return (
    <>
      <SectionTitle>Aptitude test</SectionTitle>
      <Card>
        {tests.map(t => (
          <View key={t.id} style={{ paddingVertical: 6 }}>
            <Text onPress={() => router.push(`/admin/test/${t.id}` as any)} style={{ fontWeight: '700', color: COLORS.text }}>
              {t.mode === 'physical' ? 'Physical' : 'Digital'}
              {' '}
              test · ₹
              {t.fee}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
              <Badge label={prettify(t.status)} tone={TEST_TONE[t.status] ?? 'muted'} />
              <Badge label={`Payment ${t.payment.status}`} tone={PAY_TONE[t.payment.status] ?? 'muted'} />
            </View>
          </View>
        ))}
        {tests.length === 0 && <Text style={{ color: COLORS.muted, fontSize: 13 }}>No test requested yet.</Text>}
        {can('tests', 'write') && !open && (
          eligible
            ? (
                <View style={{ marginTop: 10 }}>
                  <Chips options={MODES} value={mode} onChange={v => setMode(v as 'physical' | 'digital')} />
                  <Button
                    label="Request test"
                    loading={request.isPending}
                    onPress={() => request.mutate(
                      { studentEnquiryId: enquiryId, mode },
                      {
                        onSuccess: () => showMessage({ message: 'Test requested', type: 'success' }),
                        onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
                      },
                    )}
                  />
                </View>
              )
            : <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 8 }}>A test can be requested once the enquiry is in progress.</Text>
        )}
      </Card>
    </>
  );
}
