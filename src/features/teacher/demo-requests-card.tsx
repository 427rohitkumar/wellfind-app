import * as React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Phone } from '@/components/ui/icons';
import { client, getErrorMessage } from '@/lib/api/client';

type TeacherDemoRequest = {
  id: number;
  initiatedBy?: 'parent' | 'teacher';
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  preferredSlot?: string;
  teacherNote?: string;
  parentUser?: {
    id?: number;
    name?: string;
    phone?: string;
  } | null;
  requirement?: {
    name?: string;
    studentClass?: string;
    board?: string;
    locality?: string;
    budgetRange?: string;
    phoneNumber?: string;
  } | null;
};

function callPhone(phone?: string) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (!digits) {
    showMessage({ message: 'Contact number unlocks after acceptance.', type: 'warning' });
    return;
  }
  void Linking.openURL(`tel:${digits}`).catch(() => {
    showMessage({ message: 'Could not open phone dialer.', type: 'danger' });
  });
}

export function TeacherDemoRequestsCard() {
  const [items, setItems] = React.useState<TeacherDemoRequest[]>([]);
  const [busyId, setBusyId] = React.useState<number | null>(null);

  const load = React.useCallback(async () => {
    try {
      const { data } = await client.get<{ requests: TeacherDemoRequest[] }>('/api/teachers/me/demo-requests');
      setItems(data.requests ?? []);
    }
    catch {
      setItems([]);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const respond = async (id: number, action: 'accept' | 'decline') => {
    setBusyId(id);
    try {
      const { data } = await client.post<{ message: string }>(`/api/teachers/me/demo-requests/${id}/respond`, {
        action,
      });
      showMessage({ message: data.message, type: 'success' });
      await load();
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setBusyId(null);
    }
  };

  if (items.length === 0)
    return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Demo &amp; Teaching Requests</Text>
      {items.map((item) => {
        const req = typeof item.requirement === 'object' ? item.requirement : null;
        const isTeacherSent = item.initiatedBy === 'teacher';
        const isAccepted = item.status === 'accepted';
        const phone = isAccepted ? (req?.phoneNumber || item.parentUser?.phone || '') : '';
        const titleText = isAccepted
          ? (req?.name || item.parentUser?.name || 'Parent')
          : (req?.name || `${req?.studentClass || 'Student'} Requirement`);

        return (
          <View key={item.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.title} numberOfLines={1}>{titleText}</Text>
              <Text style={styles.status}>
                {isTeacherSent && item.status === 'pending' ? 'SENT' : item.status.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.directionTag}>
              {isTeacherSent ? 'Sent by You → Waiting for Parent' : 'Incoming Parent Request'}
            </Text>
            <Text style={styles.meta}>
              {`${req?.studentClass || 'Class'} • ${req?.board || 'Board'} • ${req?.locality || 'Patna'}`}
            </Text>
            <Text style={styles.meta}>
              {`Slot: ${item.preferredSlot || 'Flexible'}${req?.budgetRange ? ` • ${req.budgetRange}` : ''}`}
            </Text>
            {item.status === 'pending' && !isTeacherSent && (
              <View style={styles.actions}>
                <Pressable
                  style={styles.acceptBtn}
                  disabled={busyId === item.id}
                  onPress={() => void respond(item.id, 'accept')}
                >
                  <Text style={styles.acceptText}>Accept Demo</Text>
                </Pressable>
                <Pressable
                  style={styles.declineBtn}
                  disabled={busyId === item.id}
                  onPress={() => void respond(item.id, 'decline')}
                >
                  <Text style={styles.declineText}>Decline</Text>
                </Pressable>
              </View>
            )}
            {item.status === 'pending' && isTeacherSent && (
              <Text style={styles.privacyHint}>
                Parent name &amp; phone stay hidden until the parent accepts your request.
              </Text>
            )}
            {isAccepted && phone
              ? (
                  <Pressable style={styles.callBtn} onPress={() => callPhone(phone)}>
                    <Phone size={14} color="#FFFFFF" />
                    <Text style={styles.callText}>{`Call Parent (${phone})`}</Text>
                  </Pressable>
                )
              : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginBottom: 14 },
  heading: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 5,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: '#0F172A' },
  status: { fontSize: 11, fontWeight: '800', color: '#0D9488' },
  directionTag: { fontSize: 11, fontWeight: '700', color: '#6366F1' },
  meta: { fontSize: 12, color: '#475569' },
  privacyHint: { fontSize: 11, color: '#64748B', fontStyle: 'italic', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  acceptBtn: { flex: 1, backgroundColor: '#0D9488', borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  acceptText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  declineBtn: { paddingHorizontal: 16, backgroundColor: '#FEE2E2', borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  declineText: { color: '#B91C1C', fontSize: 13, fontWeight: '700' },
  callBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0D9488',
    borderRadius: 8,
    paddingVertical: 9,
  },
  callText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
