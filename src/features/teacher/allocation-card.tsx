import type { Allocation } from './api';
import * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, COLORS, formatDate, StatusBadge } from '@/components/wf';
import { RespondButtons } from './respond-buttons';

export function AllocationCard({ item, showActions = true, onPress }: { item: Allocation; showActions?: boolean; onPress?: () => void }) {
  const student = item.student;

  return (
    <Card onPress={onPress}>
      <View style={styles.top}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(student?.name ?? '?').charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>{student?.name ?? 'Student'}</Text>
          <Text style={styles.meta}>
            {[student?.studentClass, item.subject].filter(Boolean).join(' • ')}
          </Text>
        </View>
        <StatusBadge status={item.status} />
      </View>
      <View style={styles.details}>
        {student?.locality ? <Text style={styles.detail}>{`Location: ${student.locality}`}</Text> : null}
        {student?.preferredTiming ? <Text style={styles.detail}>{`Timing: ${student.preferredTiming}`}</Text> : null}
        <Text style={styles.detail}>{`Allocated: ${formatDate(item.allocatedAt ?? item.createdAt)}`}</Text>
        {item.allocationNotes ? <Text style={styles.detail}>{`Notes: ${item.allocationNotes}`}</Text> : null}
      </View>
      {showActions && item.status === 'assigned' ? <RespondButtons id={item.id} studentName={student?.name} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.navy, fontWeight: '800', fontSize: 18, fontFamily: 'Inter' },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.text, fontFamily: 'Inter' },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2, fontFamily: 'Inter' },
  details: { marginTop: 10, gap: 3 },
  detail: { fontSize: 12, color: COLORS.muted, fontFamily: 'Inter' },
});
