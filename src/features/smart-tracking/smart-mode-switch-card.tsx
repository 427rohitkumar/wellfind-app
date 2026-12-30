import type { SmartTrackingEntitlement } from './api';
import * as React from 'react';
import { LayoutAnimation, Modal, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { getErrorMessage } from '@/lib/api/client';
import { updateSmartTrackingEntitlement } from './api';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const TEACHER_BENEFITS = [
  { icon: '💰', title: 'On-Time Payments via Wellfind', desc: 'Paid on your cycle date — no asking parents or chasing delays.' },
  { icon: '📝', title: 'No Manual Copy Checking', desc: 'Homework & copy status tracked digitally in the app.' },
  { icon: '📊', title: 'Attendance & Growth Analytics', desc: 'Clear class records and visual progress tracking for every student.' },
  { icon: '🖨️', title: 'Auto-Generated Test Papers', desc: 'Just pick topics taught — ready-to-print tests generate automatically.' },
];

const PARENT_BENEFITS = [
  { icon: '📍', title: 'Live Attendance & Class Timing', desc: 'Know exact check-in/out times and daily topics covered.' },
  { icon: '📊', title: 'Progress & Growth Analytics', desc: 'Track syllabus completion, homework & weak topics visually.' },
  { icon: '📝', title: 'Auto-Generated Tests & Reports', desc: 'Topic-based tests with instant marks & monthly PDF report.' },
];

function BenefitList({ isParent }: { isParent: boolean }) {
  const items = isParent ? PARENT_BENEFITS : TEACHER_BENEFITS;
  return (
    <View style={styles.benefitList}>
      {items.map(b => (
        <View key={b.title} style={styles.benefitItem}>
          <Text style={styles.benefitIcon}>{b.icon}</Text>
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.benefitTitle}>{b.title}</Text>
            <Text style={styles.benefitDesc}>{b.desc}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function fmtShort(iso?: string | null) {
  if (!iso)
    return '';
  const d = new Date(iso.includes('T') ? iso : `${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime()))
    return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function BenefitsToggleRow({
  isParent,
  open,
  onToggle,
}: {
  isParent: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.benefitToggleRow, pressed && { opacity: 0.78 }]}
      onPress={onToggle}
      accessibilityRole="button"
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>
          {isParent ? 'Why Switch to Smart Tracking?' : 'Why Teach via Smart Tracking?'}
        </Text>
        <Text style={styles.benefitHint}>
          {isParent ? 'See 3 benefits · Attendance, tests & reports' : 'See 4 benefits · On-time pay & auto tests'}
        </Text>
      </View>
      <View style={styles.togglePill}>
        <Text style={styles.togglePillText}>{open ? 'Hide' : 'View'}</Text>
        <Text style={[styles.toggleChevron, open && styles.toggleChevronOpen]}>▾</Text>
      </View>
    </Pressable>
  );
}

function ConfirmSwitchModal({
  visible,
  isParent,
  feeSummary,
  busy,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  isParent: boolean;
  feeSummary: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.modalBg} onPress={onCancel}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <Text style={styles.modalTitle}>Send Smart Tracking Request?</Text>
          <Text style={styles.modalBody}>
            {`This sends a request to ${isParent ? 'the tutor' : 'the parent'} to switch this tuition to Smart Tracking.`}
          </Text>
          <View style={styles.modalInfoBox}>
            <Text style={styles.modalInfoText}>{feeSummary}</Text>
          </View>
          <Text style={styles.modalHint}>
            {`Nothing changes or gets charged until ${isParent ? 'the tutor' : 'the parent'} accepts.`}
          </Text>
          <View style={styles.btnRow}>
            <Pressable style={styles.declineBtn} disabled={busy} onPress={onCancel}>
              <Text style={styles.declineText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.acceptBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={onConfirm}>
              <Text style={styles.acceptText}>{busy ? 'Sending...' : 'OK, Send'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function SmartModeSwitchCard({
  demoRequestId,
  role,
  entitlement,
  onReload,
}: {
  demoRequestId: number;
  role: 'teacher' | 'parent' | 'admin';
  entitlement: SmartTrackingEntitlement;
  onReload: () => Promise<void>;
}) {
  const [busy, setBusy] = React.useState(false);
  const [showBenefits, setShowBenefits] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const p = entitlement.proration;
  const reqBy = entitlement.requestedBy; // 'none' | 'teacher' | 'parent'
  const isParent = role === 'parent';
  const isMyRequest = (isParent && reqBy === 'parent') || (!isParent && reqBy === 'teacher');
  const isIncomingRequest = reqBy !== 'none' && !isMyRequest;

  const run = async (action: 'request_upgrade' | 'accept_upgrade' | 'decline_upgrade') => {
    setBusy(true);
    try {
      const res = await updateSmartTrackingEntitlement(demoRequestId, action);
      showMessage({ message: res.message, type: 'success' });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const feeSummary = p.isProrated
    ? `+₹${p.proratedAddonFee} extra for remaining ${p.remainingDays}/${p.totalCycleDays} days (until ${fmtShort(p.cycleEndDate)}). Next month: ₹${entitlement.smartMonthlyTotal.toLocaleString('en-IN')}/mo.`
    : `₹${entitlement.baseMonthlyFee.toLocaleString('en-IN')} + ₹${p.fullAddonFee} = ₹${entitlement.smartMonthlyTotal.toLocaleString('en-IN')}/mo via Wellfind online payment.`;

  if (isIncomingRequest) {
    return (
      <View style={[styles.box, styles.incomingBox]}>
        <Text style={styles.incomingBadge}>
          {reqBy === 'teacher' ? 'REQUEST FROM TUTOR' : 'REQUEST FROM PARENT'}
        </Text>
        <Text style={styles.title}>
          {reqBy === 'teacher'
            ? 'Tutor wants to switch to Smart Tracking'
            : 'Parent wants to switch to Smart Tracking'}
        </Text>
        <Text style={styles.sub}>{feeSummary}</Text>
        <View style={styles.btnRow}>
          <Pressable style={[styles.declineBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void run('decline_upgrade')}>
            <Text style={styles.declineText}>Decline</Text>
          </Pressable>
          <Pressable style={[styles.acceptBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void run('accept_upgrade')}>
            <Text style={styles.acceptText}>{busy ? 'Confirming...' : 'Accept & Switch'}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (isMyRequest) {
    return (
      <View style={[styles.box, styles.pendingBox]}>
        <Text style={styles.pendingBadge}>WAITING FOR CONFIRMATION</Text>
        <Text style={styles.title}>
          {isParent ? 'Request sent to your tutor' : 'Request sent to parent'}
        </Text>
        <Text style={styles.sub}>
          {isParent
            ? 'Once your tutor accepts, you can complete online payment to unlock the Smart Tracking dashboard.'
            : 'Once the parent accepts, they will see the fee breakdown and pay online to unlock Smart Tracking.'}
        </Text>
        <Pressable style={styles.cancelLink} disabled={busy} onPress={() => void run('decline_upgrade')}>
          <Text style={styles.cancelLinkText}>{busy ? 'Cancelling...' : 'Cancel Request'}</Text>
        </Pressable>
      </View>
    );
  }

  const toggleBenefits = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowBenefits(v => !v);
  };

  return (
    <View style={styles.box}>
      <BenefitsToggleRow isParent={isParent} open={showBenefits} onToggle={toggleBenefits} />
      {showBenefits ? <BenefitList isParent={isParent} /> : null}
      <Text style={styles.sub}>
        {`${feeSummary} Requires confirmation from ${isParent ? 'the tutor' : 'the parent'}.`}
      </Text>
      <Pressable style={[styles.primaryBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => setConfirmOpen(true)}>
        <Text style={styles.primaryText}>
          {busy
            ? 'Sending...'
            : p.isProrated
              ? `Request Smart Tracking (+₹${p.proratedAddonFee} · ${p.remainingDays}d)`
              : `Request Smart Tracking (+₹${p.fullAddonFee}/mo)`}
        </Text>
      </Pressable>
      <ConfirmSwitchModal visible={confirmOpen} isParent={isParent} feeSummary={feeSummary} busy={busy} onCancel={() => setConfirmOpen(false)} onConfirm={() => void run('request_upgrade').finally(() => setConfirmOpen(false))} />
    </View>
  );
}

const styles = StyleSheet.create({
  benefitToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
  },
  benefitHint: { fontSize: 11.5, fontWeight: '500', color: '#475569' },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#CCFBF1',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  togglePillText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  toggleChevron: { fontSize: 12, fontWeight: '800', color: '#0F766E' },
  toggleChevronOpen: { transform: [{ rotate: '180deg' }] },
  benefitList: { gap: 8, paddingVertical: 4 },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  benefitIcon: { fontSize: 15, marginTop: 1 },
  benefitTitle: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  benefitDesc: { fontSize: 11.5, color: '#475569', lineHeight: 16 },
  box: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 14,
    padding: 13,
    gap: 8,
  },
  incomingBox: { backgroundColor: '#EFF6FF', borderColor: '#93C5FD' },
  pendingBox: { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' },
  incomingBadge: { alignSelf: 'flex-start', fontSize: 9.5, fontWeight: '800', color: '#1D4ED8', letterSpacing: 0.4 },
  pendingBadge: { alignSelf: 'flex-start', fontSize: 9.5, fontWeight: '800', color: '#B45309', letterSpacing: 0.4 },
  title: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  sub: { fontSize: 12, color: '#334155', lineHeight: 17 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  declineBtn: { flex: 1, paddingVertical: 10.5, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', alignItems: 'center' },
  declineText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  acceptBtn: { flex: 1.4, paddingVertical: 10.5, borderRadius: 10, backgroundColor: '#0F766E', alignItems: 'center' },
  acceptText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },
  primaryBtn: { backgroundColor: '#0F766E', borderRadius: 11, paddingVertical: 11.5, alignItems: 'center' },
  primaryText: { fontSize: 12.5, fontWeight: '700', color: '#FFFFFF' },
  cancelLink: { alignSelf: 'flex-start', paddingTop: 2 },
  cancelLinkText: { fontSize: 12, fontWeight: '700', color: '#B45309' },
  modalBg: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 340, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalBody: { fontSize: 13, color: '#334155', lineHeight: 19 },
  modalInfoBox: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#CCFBF1', borderRadius: 10, padding: 10 },
  modalInfoText: { fontSize: 12, fontWeight: '600', color: '#0F766E', lineHeight: 17 },
  modalHint: { fontSize: 11.5, color: '#64748B', lineHeight: 16 },
});
