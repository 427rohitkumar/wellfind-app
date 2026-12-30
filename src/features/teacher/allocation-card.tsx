import type { Allocation } from './api';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { ChevronRight, Clock } from '@/components/ui/icons';
import { COLORS, formatDate, StatusBadge } from '@/components/wf';
import { RespondButtons } from './respond-buttons';

function PinIcon({ color = '#64748B', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

export function AllocationCard({
  item,
  showActions = true,
  saasEnabled,
  onPress,
  onQuickAction,
}: {
  item: Allocation;
  showActions?: boolean;
  saasEnabled?: boolean;
  onPress?: () => void;
  onQuickAction?: () => void;
}) {
  const student = item.student;
  const isActive = item.status === 'accepted' || item.status === 'active';
  const meta = [student?.studentClass, item.subject].filter(Boolean).join(' • ');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.card, pressed && onPress && styles.cardPressed]}
    >
      <View style={styles.top}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(student?.name ?? '?').charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={1}>{student?.name ?? 'Student'}</Text>
          <Text style={styles.meta} numberOfLines={1}>{meta || 'Home Tuition'}</Text>
        </View>
        <StatusBadge status={item.status} />
      </View>

      <View style={styles.infoGrid}>
        <View style={styles.infoLeft}>
          {student?.locality
            ? (
                <View style={styles.infoItem}>
                  <PinIcon color="#64748B" size={13} />
                  <Text style={styles.infoText} numberOfLines={1}>{student.locality}</Text>
                </View>
              )
            : null}
          {student?.preferredTiming
            ? (
                <View style={styles.infoItem}>
                  <Clock color="#64748B" size={13} />
                  <Text style={styles.infoText} numberOfLines={1}>{student.preferredTiming}</Text>
                </View>
              )
            : null}
        </View>
        <View style={styles.dateBox}>
          <Text style={styles.dateLabel}>Allocated</Text>
          <Text style={styles.dateValue}>{formatDate(item.allocatedAt ?? item.createdAt)}</Text>
        </View>
      </View>

      {item.allocationNotes
        ? <Text style={styles.notes} numberOfLines={2}>{`Note: ${item.allocationNotes}`}</Text>
        : null}

      {saasEnabled !== undefined || (isActive && onQuickAction)
        ? (
            <View style={styles.footer}>
              {saasEnabled !== undefined
                ? (
                    <View style={[styles.modePill, saasEnabled ? styles.modeSmart : styles.modeBasic]}>
                      <View style={[styles.modeDot, saasEnabled ? styles.modeDotSmart : styles.modeDotBasic]} />
                      <Text style={[styles.modeText, saasEnabled ? styles.modeTextSmart : styles.modeTextBasic]}>
                        {saasEnabled ? 'Smart Tracking' : 'Basic Plan'}
                      </Text>
                    </View>
                  )
                : <View />}
              {saasEnabled && isActive && onQuickAction
                ? (
                    <Pressable style={styles.quickBtn} onPress={onQuickAction}>
                      <Text style={styles.quickBtnText}>+ Class / Test</Text>
                    </Pressable>
                  )
                : onPress
                  ? (
                      <View style={styles.actionWrap}>
                        <Text style={styles.actionText}>View Details</Text>
                        <ChevronRight size={15} color="#0F766E" />
                      </View>
                    )
                  : null}
            </View>
          )
        : null}

      {showActions && item.status === 'assigned' ? <RespondButtons id={item.id} studentName={student?.name} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 11,
    marginBottom: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardPressed: { opacity: 0.88, transform: [{ scale: 0.995 }] },
  top: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.navy, fontWeight: '800', fontSize: 16, fontFamily: 'Inter' },
  identity: { flex: 1, gap: 2 },
  name: { fontSize: 15.5, fontWeight: '700', color: COLORS.text, fontFamily: 'Inter' },
  meta: { fontSize: 12.5, color: COLORS.muted, fontWeight: '500', fontFamily: 'Inter' },
  infoGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  infoLeft: { flex: 1, gap: 5 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { fontSize: 12.5, color: '#334155', fontWeight: '500', flexShrink: 1 },
  dateBox: {
    alignItems: 'flex-end',
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  dateLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  dateValue: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 1 },
  notes: { fontSize: 12, color: '#64748B', lineHeight: 17 },
  footer: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  modeSmart: { backgroundColor: '#CCFBF1' },
  modeBasic: { backgroundColor: '#F1F5F9' },
  modeDot: { width: 5, height: 5, borderRadius: 2.5 },
  modeDotSmart: { backgroundColor: '#0F766E' },
  modeDotBasic: { backgroundColor: '#64748B' },
  modeText: { fontSize: 10.5, fontWeight: '700' },
  modeTextSmart: { color: '#0F766E' },
  modeTextBasic: { color: '#475569' },
  quickBtn: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#5EEAD4',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  quickBtnText: { color: '#0F766E', fontSize: 11.5, fontWeight: '700' },
  actionWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionText: { fontSize: 12.5, fontWeight: '700', color: '#0F766E' },
});
