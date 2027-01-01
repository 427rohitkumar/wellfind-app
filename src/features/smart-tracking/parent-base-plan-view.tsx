import type { SmartTrackingOverview } from './api';
import * as React from 'react';
import { Image, LayoutAnimation, Modal, Platform, Pressable, Share, StyleSheet, Text, UIManager, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Clock, Close } from '@/components/ui/icons';
import { SmartModeSwitchCard } from './smart-mode-switch-card';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function CalendarIcon({ color = '#0B69A3', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="3" y="4" width="18" height="18" rx="2" />
      <Path d="M16 2v4M8 2v4M3 10h18" />
    </Svg>
  );
}

function PinIcon({ color = '#64748B', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

function fmtShortDay(iso?: string | null) {
  if (!iso)
    return '—';
  const raw = iso.includes('T') ? iso : `${iso}T00:00:00Z`;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime()))
    return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function TutorHeroCard({ data }: { data: SmartTrackingOverview }) {
  const t = data.tuition;
  const ent = data.entitlement;
  const isSmartPending = (ent.trackingMode === 'smart' || ent.enabled) && !ent.enabled;
  const baseFee = ent.baseMonthlyFee || t.agreedMonthlyFee || 0;
  const initial = (t.teacherName || 'T').charAt(0).toUpperCase();

  return (
    <View style={styles.card}>
      <View style={styles.heroTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{t.teacherName}</Text>
            <View style={[styles.planPill, isSmartPending && { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.planPillText, isSmartPending && { color: '#B45309' }]}>
                {isSmartPending ? 'SMART · PENDING' : 'BASE'}
              </Text>
            </View>
          </View>
          <Text style={styles.subjectLine} numberOfLines={1}>
            {[t.subject, t.studentClass, t.board].filter(Boolean).join(' · ') || 'Home Tuition'}
          </Text>
        </View>
        <View style={styles.feeCol}>
          <Text style={styles.feeVal}>{`₹${baseFee.toLocaleString('en-IN')}`}</Text>
          <Text style={styles.feeLbl}>/month</Text>
        </View>
      </View>

      {(t.locality || t.preferredSlot)
        ? (
            <View style={styles.metaBar}>
              {t.preferredSlot
                ? (
                    <View style={styles.metaItem}>
                      <Clock color="#64748B" size={13} />
                      <Text style={styles.metaText}>{t.preferredSlot}</Text>
                    </View>
                  )
                : null}
              {t.locality
                ? (
                    <View style={styles.metaItem}>
                      <PinIcon color="#64748B" size={13} />
                      <Text style={styles.metaText}>{t.locality}</Text>
                    </View>
                  )
                : null}
            </View>
          )
        : null}
    </View>
  );
}

function PaymentDropdown({ data }: { data: SmartTrackingOverview }) {
  const [open, setOpen] = React.useState(false);
  const [zoomOpen, setZoomOpen] = React.useState(false);
  const qr = data.entitlement.teacherDirectQr;

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen(v => !v);
  };

  const shareDetails = async () => {
    if (!qr)
      return;
    const msg = [
      `Tuition Fee Payment (${data.tuition.teacherName})`,
      qr.accountHolderName ? `Name: ${qr.accountHolderName}` : '',
      qr.upiId ? `UPI ID: ${qr.upiId}` : '',
      qr.bankName ? `Bank: ${qr.bankName}${qr.ifscCode ? ` (${qr.ifscCode})` : ''}` : '',
    ].filter(Boolean).join('\n');
    await Share.share({ message: msg }).catch(() => undefined);
  };

  const subtitle = qr
    ? ([qr.qrCodeUrl ? 'QR' : '', qr.upiId ? 'UPI' : '', qr.bankName ? 'Bank' : ''].filter(Boolean).join(' · ') || 'Direct')
    : 'Direct UPI / Cash';

  return (
    <View style={styles.payDropWrap}>
      <Pressable style={styles.payDropHead} onPress={toggle} accessibilityRole="button">
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={styles.payDropTitle}>Payment Options</Text>
          <Text style={styles.payDropSub}>{subtitle}</Text>
        </View>
        <View style={styles.payDropToggle}>
          <Text style={styles.payDropToggleText}>{open ? 'Hide ▴' : 'View ▾'}</Text>
        </View>
      </Pressable>

      {open
        ? (
            <View style={styles.payDropBody}>
              {qr
                ? (
                    <>
                      {qr.qrCodeUrl
                        ? (
                            <Pressable onPress={() => setZoomOpen(true)} style={styles.qrRow}>
                              <Image source={{ uri: qr.qrCodeUrl }} style={styles.qrThumb} resizeMode="contain" />
                              <View style={{ flex: 1, gap: 2 }}>
                                <Text style={styles.qrName}>Scan QR Code</Text>
                                <Text style={styles.qrHint}>Tap to zoom full screen</Text>
                              </View>
                            </Pressable>
                          )
                        : null}
                      {qr.upiId
                        ? (
                            <View style={styles.detailStrip}>
                              <Text style={styles.detailLabel}>UPI ID</Text>
                              <Text style={styles.detailVal}>{qr.upiId}</Text>
                            </View>
                          )
                        : null}
                      {qr.bankName || qr.ifscCode
                        ? (
                            <View style={styles.detailStrip}>
                              <Text style={styles.detailLabel}>Bank Details</Text>
                              <Text style={styles.detailVal}>
                                {[qr.accountHolderName, qr.bankName, qr.ifscCode].filter(Boolean).join(' · ')}
                              </Text>
                            </View>
                          )
                        : null}
                      <Pressable style={styles.shareBtn} onPress={() => void shareDetails()}>
                        <Text style={styles.shareBtnText}>Share Payment Details</Text>
                      </Pressable>
                    </>
                  )
                : (
                    <Text style={styles.emptyPayText}>
                      Pay your tutor directly via UPI, cash, or bank transfer. QR / UPI / Bank details will appear here once your tutor adds them.
                    </Text>
                  )}
            </View>
          )
        : null}

      <Modal visible={zoomOpen} transparent animationType="fade" onRequestClose={() => setZoomOpen(false)}>
        <Pressable style={styles.modalBg} onPress={() => setZoomOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Tutor Payment QR</Text>
              <Pressable onPress={() => setZoomOpen(false)} hitSlop={8}>
                <Close color="#64748B" size={18} />
              </Pressable>
            </View>
            {qr?.qrCodeUrl ? <Image source={{ uri: qr.qrCodeUrl }} style={styles.qrLarge} resizeMode="contain" /> : null}
            {qr?.upiId ? <Text style={styles.qrLargeUpi}>{qr.upiId}</Text> : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SimpleScheduleCard({ data }: { data: SmartTrackingOverview }) {
  const ent = data.entitlement;
  const cycle = ent.billingCycle;
  const demo = ent.demoTrial;
  const demoDates = demo?.demoDatesCompleted ?? [];
  const startRaw = data.tuition.classStartedAt || null;

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Class Schedule</Text>
        <View style={styles.schedulePill}>
          <CalendarIcon color="#0B69A3" size={12} />
          <Text style={styles.schedulePillText}>Monthly Cycle</Text>
        </View>
      </View>

      <View style={styles.statGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statLbl}>Started On</Text>
          <Text style={styles.statVal}>{startRaw ? fmtShortDay(startRaw) : 'Not set'}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLbl}>Next Fee Due</Text>
          <Text style={[styles.statVal, { color: '#0B69A3' }]}>
            {startRaw ? fmtShortDay(cycle?.nextDueDate) : 'Pending'}
          </Text>
        </View>
      </View>

      <Text style={styles.demoNote}>
        {demoDates.length > 0
          ? `Demo taken: ${demoDates.map(fmtShortDay).join(', ')} (${demoDates.length} day${demoDates.length > 1 ? 's' : ''})`
          : `Demo period: ${demo?.demoDays ?? 2} day${(demo?.demoDays ?? 2) > 1 ? 's' : ''}`}
      </Text>

      <PaymentDropdown data={data} />
    </View>
  );
}

export function ParentBasePlanView({
  demoRequestId,
  data,
  onReload,
}: {
  demoRequestId: number;
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const hasIncomingRequest = data.entitlement.requestedBy === 'teacher';
  const isAlreadySmart = data.entitlement.trackingMode === 'smart' || data.entitlement.enabled;

  return (
    <View style={styles.wrap}>
      {hasIncomingRequest && !isAlreadySmart
        ? <SmartModeSwitchCard demoRequestId={demoRequestId} role="parent" entitlement={data.entitlement} onReload={onReload} />
        : null}

      <TutorHeroCard data={data} />
      <SimpleScheduleCard data={data} />

      {!hasIncomingRequest && !isAlreadySmart
        ? <SmartModeSwitchCard demoRequestId={demoRequestId} role="parent" entitlement={data.entitlement} onReload={onReload} />
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 11, paddingBottom: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 11,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#101D36', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 15.5, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  planPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  planPillText: { fontSize: 9.5, fontWeight: '800', color: '#475569', letterSpacing: 0.4 },
  subjectLine: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  feeCol: { alignItems: 'flex-end', paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: '#E2E8F0' },
  feeVal: { fontSize: 15.5, fontWeight: '800', color: '#0F766E' },
  feeLbl: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  metaBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, backgroundColor: '#F8FAFC', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, fontWeight: '600', color: '#334155' },

  schedulePill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  schedulePillText: { fontSize: 10.5, fontWeight: '700', color: '#0B69A3' },
  statGrid: { flexDirection: 'row', gap: 9 },
  statBox: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 11, padding: 11, gap: 2 },
  statLbl: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  statVal: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  demoNote: { fontSize: 12, fontWeight: '500', color: '#64748B' },

  payDropWrap: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 10, gap: 9 },
  payDropHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  payDropTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  payDropSub: { fontSize: 11.5, fontWeight: '500', color: '#64748B' },
  payDropToggle: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#CCFBF1' },
  payDropToggleText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  payDropBody: { gap: 8 },
  qrRow: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 9, borderWidth: 1, borderColor: '#E2E8F0' },
  qrThumb: { width: 58, height: 58, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  qrHint: { fontSize: 11, fontWeight: '600', color: '#0F766E' },
  qrName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  detailStrip: { backgroundColor: '#F8FAFC', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, gap: 2, borderWidth: 1, borderColor: '#E2E8F0' },
  detailLabel: { fontSize: 10.5, fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.3 },
  detailVal: { fontSize: 12.5, fontWeight: '600', color: '#0F172A' },
  shareBtn: { alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: '#CCFBF1' },
  shareBtnText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  emptyPayText: { fontSize: 12, color: '#64748B', lineHeight: 17, backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10 },

  modalBg: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 320, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, alignItems: 'center', gap: 12 },
  modalHead: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  qrLarge: { width: 220, height: 220, borderRadius: 12, backgroundColor: '#F8FAFC' },
  qrLargeUpi: { fontSize: 13, fontWeight: '700', color: '#334155' },
});
