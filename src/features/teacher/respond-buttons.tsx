import * as React from 'react';
import { Modal, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Button, COLORS, Field } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { useUpdateMyAllocationStatus } from './api';

/** Accept / Reject a new allocation, with an optional note or reason. */
export function RespondButtons({ id, studentName }: { id: number; studentName?: string }) {
  const mutation = useUpdateMyAllocationStatus();
  const [status, setStatus] = React.useState<'accepted' | 'rejected' | null>(null);
  const [reason, setReason] = React.useState('');

  const confirm = () => {
    if (!status)
      return;
    mutation.mutate(
      { id, status, reason: reason.trim() || undefined },
      {
        onSuccess: () => {
          showMessage({ message: `Allocation ${status}`, type: status === 'accepted' ? 'success' : 'info' });
          setStatus(null);
          setReason('');
        },
        onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
      },
    );
  };

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        <Button label="Reject" variant="dangerOutline" style={{ flex: 1 }} onPress={() => setStatus('rejected')} />
        <Button label="Accept" style={{ flex: 1 }} onPress={() => setStatus('accepted')} />
      </View>
      <Modal visible={status !== null} transparent animationType="slide" onRequestClose={() => setStatus(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 30 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: COLORS.text }}>{status === 'accepted' ? 'Accept allocation' : 'Reject allocation'}</Text>
            <Text style={{ color: COLORS.muted, fontSize: 12, marginBottom: 10 }}>{studentName}</Text>
            <Field label={status === 'rejected' ? 'Reason (recommended)' : 'Note (optional)'} multiline value={reason} onChangeText={setReason} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Cancel" variant="outline" style={{ flex: 1 }} onPress={() => setStatus(null)} />
              <Button label={status === 'accepted' ? 'Confirm accept' : 'Confirm reject'} variant={status === 'accepted' ? 'primary' : 'danger'} loading={mutation.isPending} style={{ flex: 1 }} onPress={confirm} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
