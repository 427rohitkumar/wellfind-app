import type { TeacherDemoRequest } from './requests-data';
import { useFocusEffect, useRouter } from 'expo-router';
import * as React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Phone } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { client } from '@/lib/api/client';

function getPhone(item: TeacherDemoRequest) {
  return (item.requirement?.phoneNumber || item.parentUser?.phoneNumber || item.parentUser?.phone || '').trim();
}

function callStudentParent(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) {
    showMessage({ message: 'Phone number is not available.', type: 'warning' });
    return;
  }
  void Linking.openURL(`tel:${digits}`).catch(() => {
    showMessage({ message: 'Could not open phone dialer.', type: 'danger' });
  });
}

function ConfirmedStudentCard({ item, nowMs }: { item: TeacherDemoRequest; nowMs: number }) {
  const name = item.requirement?.name || 'Parent';
  const phone = getPhone(item);
  const days = item.confirmedAt
    ? Math.max(1, Math.ceil((nowMs - Date.parse(item.confirmedAt)) / 86_400_000))
    : 1;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.meta}>
            {[item.requirement?.studentClass, item.requirement?.board, item.requirement?.locality].filter(Boolean).join(' • ') || 'Active Student'}
          </Text>
        </View>
        <View style={styles.daysBadge}>
          <Text style={styles.daysText}>{`${days}d active`}</Text>
        </View>
      </View>

      <Text style={styles.detail}>{`Subjects: ${item.subjects || 'All Subjects'}`}</Text>
      <Text style={styles.detail}>
        {`Timing: ${item.preferredSlot || 'Flexible'} • Budget: ${item.requirement?.budgetRange || '—'}`}
      </Text>

      {phone
        ? (
            <Pressable style={styles.callBtn} onPress={() => callStudentParent(phone)}>
              <Phone size={15} color="#FFFFFF" />
              <Text style={styles.callBtnText}>{`Call ${item.requesterType === 'Student' ? 'Student' : 'Parent'} (${phone})`}</Text>
            </Pressable>
          )
        : null}
    </View>
  );
}

export function TeacherMyStudentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [students, setStudents] = React.useState<TeacherDemoRequest[]>([]);
  const [refreshing, setRefreshing] = React.useState(false);
  const [nowMs] = React.useState(() => Date.now());

  const load = React.useCallback(async () => {
    try {
      const { data } = await client.get<{ requests: TeacherDemoRequest[] }>('/api/teachers/me/demo-requests');
      setStudents((data.requests ?? []).filter(r => r.bookingStatus === 'confirmed'));
    }
    catch {
      setStudents([]);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen
      title="My Students"
      subtitle="Confirmed students actively learning with you"
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }}
      bottomInset={insets.bottom + 70}
    >
      {students.length === 0
        ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Confirmed Students Yet</Text>
              <Text style={styles.emptySub}>
                Accept demo requests and speak with parents. When a parent books you and you confirm, the student appears here.
              </Text>
              <Pressable style={styles.ctaBtn} onPress={() => router.push('/(teacher)/requests')}>
                <Text style={styles.ctaText}>Open Requests</Text>
              </Pressable>
            </View>
          )
        : (
            <View style={styles.list}>
              {students.map(s => <ConfirmedStudentCard key={s.id} item={s} nowMs={nowMs} />)}
            </View>
          )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  name: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  meta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  daysBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  daysText: { color: '#15803D', fontSize: 11, fontWeight: '800' },
  detail: { fontSize: 12.5, color: '#334155' },
  callBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 10,
  },
  callBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19 },
  ctaBtn: {
    marginTop: 6,
    backgroundColor: '#0D9488',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  ctaText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
