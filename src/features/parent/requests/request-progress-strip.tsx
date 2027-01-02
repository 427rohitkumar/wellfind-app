import type { DemoRequestItem } from '../map/api';
import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

const DECLINE_REASONS = ['Teaching style not a fit', 'Fee high', 'Timing mismatch', 'Already found'] as const;

export function RequestProgressStrip({ item }: { item: DemoRequestItem }) {
  if (item.status === 'declined' || item.status === 'cancelled')
    return null;

  const step1Done = item.status === 'accepted';
  const step2Done = item.bookingStatus === 'parent_booked' || item.bookingStatus === 'confirmed';
  const step3Done = Boolean(item.parentFeeConfirmed) && item.bookingStatus === 'confirmed';

  const steps = [
    { label: 'Demo', done: step1Done, active: !step1Done },
    { label: 'Booked', done: step2Done, active: step1Done && !step2Done },
    { label: 'Fee Confirmed', done: step3Done, active: item.bookingStatus === 'confirmed' && !step3Done },
  ];

  return (
    <View style={styles.strip}>
      {steps.map((s, idx) => (
        <React.Fragment key={s.label}>
          <View style={styles.step}>
            <View style={[styles.dot, s.done && styles.dotDone, s.active && styles.dotActive]}>
              <Text style={[styles.dotTxt, (s.done || s.active) && styles.dotTxtLight]}>
                {s.done ? '✓' : String(idx + 1)}
              </Text>
            </View>
            <Text style={[styles.stepLabel, s.done && styles.labelDone, s.active && styles.labelActive]}>
              {s.label}
            </Text>
          </View>
          {idx < steps.length - 1 ? <View style={[styles.line, s.done && styles.lineDone]} /> : null}
        </React.Fragment>
      ))}
    </View>
  );
}

export function DeclineReasonModal({
  visible,
  busy,
  onSelect,
  onClose,
}: {
  visible: boolean;
  busy: boolean;
  onSelect: (reason?: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={e => e.stopPropagation()}>
          <Text style={styles.modalTitle}>Why wasn&apos;t this tutor a fit?</Text>
          <Text style={styles.modalSub}>We&apos;ll set this tutor aside so you can find a better match nearby.</Text>
          <View style={styles.chipsCol}>
            {DECLINE_REASONS.map(reason => (
              <Pressable key={reason} style={styles.reasonBtn} disabled={busy} onPress={() => onSelect(reason)}>
                <Text style={styles.reasonText}>{reason}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.footerRow}>
            <Pressable style={styles.cancelBtn} disabled={busy} onPress={onClose}>
              <Text style={styles.cancelText}>Back</Text>
            </Pressable>
            <Pressable style={styles.skipBtn} disabled={busy} onPress={() => onSelect(undefined)}>
              <Text style={styles.skipText}>{busy ? 'Declining...' : 'Skip & Decline'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  step: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: {
    width: 17,
    height: 17,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: '#16A34A' },
  dotActive: { backgroundColor: '#0D9488' },
  dotTxt: { fontSize: 9.5, fontWeight: '800', color: '#64748B' },
  dotTxtLight: { color: '#FFFFFF' },
  stepLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  labelDone: { color: '#15803D' },
  labelActive: { color: '#0F766E' },
  line: { flex: 1, height: 1.5, backgroundColor: '#E2E8F0', marginHorizontal: 5 },
  lineDone: { backgroundColor: '#16A34A' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.54)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 12, color: '#64748B', lineHeight: 17 },
  chipsCol: { gap: 8, marginTop: 2 },
  reasonBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  reasonText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  footerRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: { fontSize: 13, fontWeight: '700', color: '#334155' },
  skipBtn: {
    flex: 1.3,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  skipText: { fontSize: 13, fontWeight: '800', color: '#B91C1C' },
});
