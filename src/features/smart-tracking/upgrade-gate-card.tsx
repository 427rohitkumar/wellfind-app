import type { SmartTrackingEntitlement } from './api';
import * as React from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { getErrorMessage } from '@/lib/api/client';
import { updateSmartTrackingEntitlement } from './api';
import { SmartModeSwitchCard } from './smart-mode-switch-card';

const BENEFITS = [
  'Live class check-in, check-out & attendance calendar',
  'Daily topic covered, homework & copy-checking updates',
  'Syllabus progress tracker & test score reports',
  'Monthly progress report & verified Wellfind payment receipts',
];

function isoOffset(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function fmtShort(isoDate?: string) {
  if (!isoDate)
    return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime()))
    return isoDate;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function TeacherDirectQrBox({ entitlement }: { entitlement: SmartTrackingEntitlement }) {
  const qr = entitlement.teacherDirectQr;
  if (!qr) {
    return (
      <View style={styles.qrEmptyBox}>
        <Text style={styles.qrEmptyTitle}>Direct Payment to Teacher</Text>
        <Text style={styles.qrEmptySub}>
          The tutor has not uploaded a QR code yet. Please manage payment directly with the tutor via their preferred UPI / bank account.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.qrCard}>
      <Text style={styles.qrHeading}>Pay Directly to Teacher (No Razorpay)</Text>
      {qr.qrCodeUrl
        ? <Image source={{ uri: qr.qrCodeUrl }} style={styles.qrImage} resizeMode="contain" />
        : null}
      <View style={styles.qrDetails}>
        {qr.accountHolderName ? <Text style={styles.qrName}>{qr.accountHolderName}</Text> : null}
        {qr.upiId ? <Text style={styles.qrMeta}>{`UPI ID: ${qr.upiId}`}</Text> : null}
        {qr.bankName ? <Text style={styles.qrMeta}>{`${qr.bankName}${qr.ifscCode ? ` · ${qr.ifscCode}` : ''}`}</Text> : null}
      </View>
    </View>
  );
}

function NormalStudyCard({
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
  const isParent = role === 'parent';

  return (
    <View style={styles.card}>
      <View style={[styles.topBadge, styles.normalBadge]}>
        <Text style={[styles.topBadgeText, styles.normalBadgeText]}>
          NORMAL STUDY · DIRECT PAYMENT
        </Text>
      </View>

      <Text style={styles.title}>
        {isParent ? 'Normal Study Mode Active' : 'Managing Student in Normal Mode'}
      </Text>
      <Text style={styles.sub}>
        Monthly fee is paid directly between parent and teacher using the teacher&apos;s own QR code (not via Razorpay). Test reports, copy-checking, and digital tracking are turned off.
      </Text>

      <View style={styles.cycleBox}>
        <View style={styles.cycleRow}>
          <Text style={styles.cycleLabel}>Base Monthly Fee (Direct)</Text>
          <Text style={styles.cycleFee}>{`₹${(entitlement.baseMonthlyFee || entitlement.finalMonthlyFee).toLocaleString('en-IN')}/mo`}</Text>
        </View>
        {entitlement.billingCycle?.cycleEndDate
          ? (
              <View style={styles.cycleRow}>
                <Text style={styles.cycleLabel}>Current Cycle Ends</Text>
                <Text style={styles.cycleVal}>{fmtShort(entitlement.billingCycle.cycleEndDate)}</Text>
              </View>
            )
          : null}
      </View>

      <TeacherDirectQrBox entitlement={entitlement} />

      <SmartModeSwitchCard
        demoRequestId={demoRequestId}
        role={role}
        entitlement={entitlement}
        onReload={onReload}
      />
    </View>
  );
}

function PaymentActions({
  isParent,
  entitlement,
  busy,
  startDate,
  setStartDate,
  onAction,
}: {
  isParent: boolean;
  entitlement: SmartTrackingEntitlement;
  busy: boolean;
  startDate: string;
  setStartDate: (val: string) => void;
  onAction: (
    action: 'request_upgrade' | 'pay_advance_online' | 'set_demo_days' | 'switch_mode',
    extra?: { demoDays?: number; classStartedAt?: string; targetMode?: 'basic' | 'smart'; payProratedOnly?: boolean },
  ) => Promise<void>;
}) {
  const finalFee = entitlement.finalMonthlyFee || 0;
  const p = entitlement.proration;
  const totalPayable = p.isProrated ? entitlement.baseMonthlyFee + p.proratedAddonFee : finalFee;
  const teacherRequested = entitlement.requestedBy === 'teacher';

  if (!isParent) {
    return (
      <View style={{ gap: 8 }}>
        {teacherRequested
          ? <View style={styles.pendingBox}><Text style={styles.pendingText}>Payment reminder sent · Waiting for parent payment</Text></View>
          : (
              <Pressable style={[styles.primaryBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void onAction('request_upgrade')}>
                <Text style={styles.primaryBtnText}>{busy ? 'Sending...' : 'Send Payment Reminder'}</Text>
              </Pressable>
            )}
        <Pressable style={styles.secondaryBtn} disabled={busy} onPress={() => void onAction('switch_mode', { targetMode: 'basic' })}>
          <Text style={styles.secondaryBtnText}>Switch Student to Normal Study (Direct QR)</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ gap: 9 }}>
      {!p.isProrated
        ? (
            <>
              <Text style={styles.pickerLabel}>Regular Classes Start From</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[{ label: 'Today', val: isoOffset(0) }, { label: 'Tomorrow', val: isoOffset(1) }].map(opt => (
                  <Pressable key={opt.label} style={[styles.dateChip, startDate === opt.val && styles.dateChipActive]} onPress={() => setStartDate(opt.val)}>
                    <Text style={[styles.dateChipText, startDate === opt.val && styles.dateChipTextActive]}>{`${opt.label} (${fmtShort(opt.val)})`}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput style={styles.dateInput} value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" placeholderTextColor="#94A3B8" />
            </>
          )
        : null}
      <Pressable
        style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={() =>
          void onAction('pay_advance_online', { classStartedAt: `${startDate.trim()}T00:00:00.000Z`, payProratedOnly: false })}
      >
        <Text style={styles.primaryBtnText}>
          {busy ? 'Processing...' : `Pay ₹${totalPayable.toLocaleString('en-IN')} Online (via Wellfind)`}
        </Text>
      </Pressable>
      <Pressable style={styles.secondaryBtn} disabled={busy} onPress={() => void onAction('switch_mode', { targetMode: 'basic' })}>
        <Text style={styles.secondaryBtnText}>Switch to Normal Study (Direct Teacher QR)</Text>
      </Pressable>
    </View>
  );
}

function SmartTrackingPaymentCard({
  role,
  entitlement,
  busy,
  startDate,
  setStartDate,
  onAction,
}: {
  role: 'teacher' | 'parent' | 'admin';
  entitlement: SmartTrackingEntitlement;
  busy: boolean;
  startDate: string;
  setStartDate: (val: string) => void;
  onAction: (
    action: 'request_upgrade' | 'pay_advance_online' | 'set_demo_days' | 'switch_mode',
    extra?: { demoDays?: number; classStartedAt?: string; targetMode?: 'basic' | 'smart'; payProratedOnly?: boolean },
  ) => Promise<void>;
}) {
  const isParent = role === 'parent';
  const finalFee = entitlement.finalMonthlyFee || 0;
  const cycle = entitlement.billingCycle;
  const p = entitlement.proration;
  const addonPayable = p.isProrated ? p.proratedAddonFee : p.fullAddonFee;
  const totalPayable = p.isProrated ? entitlement.baseMonthlyFee + p.proratedAddonFee : finalFee;

  return (
    <View style={styles.card}>
      <View style={styles.topBadge}>
        <Text style={styles.topBadgeText}>
          {entitlement.status === 'paused' ? 'TRACKING PAUSED' : 'SMART TRACKING · ONLINE PAYMENT DUE'}
        </Text>
      </View>

      <Text style={styles.title}>
        {isParent ? 'Complete Advance Payment to Unlock Smart Tracking' : 'Waiting for Advance Payment via Wellfind'}
      </Text>
      <Text style={styles.sub}>
        {p.isProrated
          ? `On Smart Tracking, the full monthly fee is paid in advance via Wellfind (add-on prorated for remaining ${p.remainingDays}/${p.totalCycleDays} days until ${fmtShort(p.cycleEndDate)}). Wellfind pays your tutor on time.`
          : 'Pay the full monthly tuition fee in advance via Wellfind. Wellfind manages payouts to your tutor on time each monthly cycle.'}
      </Text>

      <View style={styles.cycleBox}>
        <View style={styles.cycleRow}>
          <Text style={styles.cycleLabel}>Base Tuition Fee</Text>
          <Text style={styles.cycleVal}>{`₹${entitlement.baseMonthlyFee.toLocaleString('en-IN')}`}</Text>
        </View>
        <View style={styles.cycleRow}>
          <Text style={styles.cycleLabel}>
            {p.isProrated ? `Smart Tracking (${p.remainingDays}/${p.totalCycleDays} days)` : 'Smart Tracking Add-on'}
          </Text>
          <Text style={styles.cycleVal}>{`+₹${addonPayable.toLocaleString('en-IN')}`}</Text>
        </View>
        <View style={styles.cycleRow}>
          <Text style={styles.cycleLabel}>Total Payable (Wellfind)</Text>
          <Text style={styles.cycleFee}>{`₹${totalPayable.toLocaleString('en-IN')}`}</Text>
        </View>
        {cycle?.cycleEndDate
          ? (
              <View style={styles.cycleRow}>
                <Text style={styles.cycleLabel}>Cycle Ends</Text>
                <Text style={styles.cycleVal}>{fmtShort(cycle.cycleEndDate)}</Text>
              </View>
            )
          : null}
      </View>

      <View style={styles.benefits}>
        {BENEFITS.map(item => (
          <View key={item} style={styles.benefitRow}>
            <Text style={styles.check}>✓</Text>
            <Text style={styles.benefitText}>{item}</Text>
          </View>
        ))}
      </View>

      <PaymentActions
        isParent={isParent}
        entitlement={entitlement}
        busy={busy}
        startDate={startDate}
        setStartDate={setStartDate}
        onAction={onAction}
      />
    </View>
  );
}

export function SmartTrackingGateCard({
  demoRequestId,
  role,
  entitlement,
  onUpdated,
}: {
  demoRequestId: number;
  role: 'teacher' | 'parent' | 'admin';
  entitlement: SmartTrackingEntitlement;
  onUpdated: () => Promise<void>;
}) {
  const [busy, setBusy] = React.useState(false);
  const [startDate, setStartDate] = React.useState<string>(() => isoOffset(0));

  const runAction = async (
    action: 'request_upgrade' | 'pay_advance_online' | 'set_demo_days' | 'switch_mode' | 'set_teacher_offer',
    extra?: {
      demoDays?: number;
      classStartedAt?: string;
      targetMode?: 'basic' | 'smart';
      teacherOffersSmartTracking?: boolean;
      payProratedOnly?: boolean;
    },
  ) => {
    setBusy(true);
    try {
      const res = await updateSmartTrackingEntitlement(demoRequestId, action, extra);
      showMessage({ message: res.message, type: 'success' });
      await onUpdated();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  if (entitlement.status === 'normal_study' || entitlement.trackingMode === 'basic') {
    return <NormalStudyCard demoRequestId={demoRequestId} role={role} entitlement={entitlement} onReload={onUpdated} />;
  }

  return (
    <SmartTrackingPaymentCard
      role={role}
      entitlement={entitlement}
      busy={busy}
      startDate={startDate}
      setStartDate={setStartDate}
      onAction={runAction}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
    marginTop: 6,
  },
  topBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  topBadgeText: { fontSize: 10, fontWeight: '700', color: '#B45309', letterSpacing: 0.4 },
  normalBadge: { backgroundColor: '#F1F5F9' },
  normalBadgeText: { color: '#334155' },
  title: { fontSize: 16.5, fontWeight: '700', color: '#0F172A', lineHeight: 22 },
  sub: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  cycleBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 7,
  },
  cycleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cycleLabel: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  cycleVal: { fontSize: 12.5, color: '#0F172A', fontWeight: '600' },
  cycleFee: { fontSize: 14, color: '#0F766E', fontWeight: '700' },
  qrCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 8,
  },
  qrHeading: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  qrImage: { width: 170, height: 170, borderRadius: 10, backgroundColor: '#FFFFFF' },
  qrDetails: { alignItems: 'center', gap: 2 },
  qrName: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  qrMeta: { fontSize: 12, color: '#475569', fontWeight: '500' },
  qrEmptyBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  qrEmptyTitle: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  qrEmptySub: { fontSize: 12, color: '#64748B', lineHeight: 17 },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
  },
  offerRowActive: { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' },
  offerTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  offerSub: { fontSize: 11.5, color: '#64748B' },
  togglePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
  },
  togglePillOn: { backgroundColor: '#0F766E' },
  togglePillText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  togglePillTextOn: { color: '#FFFFFF' },
  switchBox: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 14,
    padding: 13,
    gap: 8,
  },
  switchTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F766E' },
  switchSub: { fontSize: 12, color: '#334155', lineHeight: 17 },
  benefits: { gap: 6, paddingVertical: 2 },
  benefitRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  check: { fontSize: 12.5, fontWeight: '700', color: '#0D9488', marginTop: 1 },
  benefitText: { flex: 1, fontSize: 12.5, color: '#334155', lineHeight: 18 },
  pickerLabel: { fontSize: 12, fontWeight: '600', color: '#334155' },
  dateChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  dateChipActive: { backgroundColor: '#F0FDFA', borderColor: '#0D9488' },
  dateChipText: { fontSize: 11.5, fontWeight: '500', color: '#475569' },
  dateChipTextActive: { color: '#0F766E', fontWeight: '600' },
  dateInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12.5,
    color: '#0F172A',
  },
  pendingBox: { backgroundColor: '#FEF3C7', borderRadius: 10, padding: 12, alignItems: 'center' },
  pendingText: { fontSize: 12, fontWeight: '600', color: '#B45309' },
  primaryBtn: { backgroundColor: '#0F766E', borderRadius: 12, paddingVertical: 12.5, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  secondaryBtnText: { color: '#334155', fontSize: 12.5, fontWeight: '600' },
  secureNote: { fontSize: 11, color: '#64748B', textAlign: 'center', lineHeight: 16 },
});
