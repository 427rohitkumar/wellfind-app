import type { SmartTrackingOverview } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Image, Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ChevronRight, Clock, Close } from '@/components/ui/icons';

import { NavigateMapsButton } from '@/components/wf/google-maps-nav';
import { getErrorMessage } from '@/lib/api/client';
import { updateSmartTrackingEntitlement } from './api';
import { ClassTimingModal, parseClassSlot } from './class-timing-modal';
import { CalendarPickerModal } from './inline-calendar-picker';
import { SmartModeSwitchCard } from './smart-mode-switch-card';

function PinIcon({ color = '#64748B', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

function CalendarIcon({ color = '#0B69A3', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="3" y="4" width="18" height="18" rx="2" />
      <Path d="M16 2v4M8 2v4M3 10h18" />
    </Svg>
  );
}

function BookOpenIcon({ color = '#0F766E', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <Path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </Svg>
  );
}

function ShareIcon({ color = '#0F766E', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="18" cy="5" r="3" />
      <Circle cx="6" cy="12" r="3" />
      <Circle cx="18" cy="19" r="3" />
      <Path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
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

function ordinalDay(iso?: string | null) {
  if (!iso)
    return 'Monthly';
  const raw = iso.includes('T') ? iso : `${iso}T00:00:00Z`;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime()))
    return 'Monthly';
  const day = d.getUTCDate();
  const s = ['th', 'st', 'nd', 'rd'];
  const v = day % 100;
  return `${day}${s[(v - 20) % 10] || s[v] || s[0]} of month`;
}

function addMonthsIso(iso?: string | null, months = 1): string | null {
  if (!iso)
    return null;
  const raw = iso.includes('T') ? iso : `${iso}T00:00:00Z`;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime()))
    return null;
  const targetDay = d.getUTCDate();
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(targetDay, lastDay));
  return next.toISOString().slice(0, 10);
}

function StudentHeroCard({
  tuition,
  baseFee,
  isTeacher,
  isSmartPending,
}: {
  tuition: SmartTrackingOverview['tuition'];
  baseFee: number;
  isTeacher: boolean;
  isSmartPending: boolean;
}) {
  const initial = (tuition.studentName || 'S').charAt(0).toUpperCase();
  return (
    <View style={styles.heroCard}>
      <View style={styles.heroTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.heroNameRow}>
            <Text style={styles.heroName} numberOfLines={1}>{tuition.studentName}</Text>
            <View style={[styles.planBadge, isSmartPending && { backgroundColor: '#FEF3C7' }]}>
              <Text style={[styles.planBadgeText, isSmartPending && { color: '#B45309' }]}>
                {isSmartPending ? 'SMART · PENDING' : 'BASE'}
              </Text>
            </View>
          </View>
          <View style={styles.chipRow}>
            {tuition.studentClass ? <View style={styles.chip}><Text style={styles.chipText}>{tuition.studentClass}</Text></View> : null}
            {tuition.board ? <View style={styles.chip}><Text style={styles.chipText}>{tuition.board}</Text></View> : null}
          </View>
        </View>
        <View style={styles.feeBadge}>
          <Text style={styles.feeAmount}>{`₹${baseFee.toLocaleString('en-IN')}`}</Text>
          <Text style={styles.feeSub}>/month</Text>
        </View>
      </View>

      <View style={styles.heroMetaBar}>
        <View style={styles.metaItem}>
          <BookOpenIcon color="#0F766E" size={13} />
          <Text style={styles.metaText} numberOfLines={1}>{tuition.subject || 'All Subjects'}</Text>
        </View>
        {tuition.locality
          ? (
              <View style={styles.metaItem}>
                <PinIcon color="#64748B" size={13} />
                <Text style={styles.metaText} numberOfLines={1}>{tuition.locality}</Text>
              </View>
            )
          : null}
        {tuition.preferredSlot
          ? (
              <View style={styles.metaItem}>
                <Clock color="#64748B" size={13} />
                <Text style={styles.metaText} numberOfLines={1}>{tuition.preferredSlot}</Text>
              </View>
            )
          : null}
      </View>
      {isTeacher && tuition.studentCoords
        ? (
            <NavigateMapsButton
              origin={tuition.teacherCoords}
              destination={tuition.studentCoords}
              label="Navigate to Student Home (Google Maps)"
              compact
            />
          )
        : null}
    </View>
  );
}

function isoDayOffset(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function ClassTimingSection({
  demoRequestId,
  preferredSlot,
  onReload,
}: {
  demoRequestId: number;
  preferredSlot?: string | null;
  onReload: () => Promise<void>;
}) {
  const [open, setOpen] = React.useState(false);
  const parsed = parseClassSlot(preferredSlot);

  return (
    <View style={styles.subSection}>
      <View style={styles.subHead}>
        <Text style={styles.subTitle}>Class Timing</Text>
        <Pressable style={styles.calendarOpenBtn} onPress={() => setOpen(true)}>
          <Clock color="#0F766E" size={13} />
          <Text style={styles.calendarOpenText}>{parsed ? 'Change' : 'Set Timing'}</Text>
        </Pressable>
      </View>
      <Text style={styles.helperText}>
        {parsed
          ? `${parsed.startLabel} – ${parsed.endLabel} (${parsed.durationLabel})${parsed.reminderMinutesBefore > 0 ? ` · Reminder ${parsed.reminderLabel} (${parsed.reminderMinutesBefore}m before)` : ' · No reminder'}`
          : `${preferredSlot || 'Flexible'} — pick exact start time & duration (e.g. 5:00 PM – 6:30 PM)`}
      </Text>
      <ClassTimingModal
        visible={open}
        demoRequestId={demoRequestId}
        initialSlot={preferredSlot}
        onSaved={onReload}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

function DemoVisitsSection({
  demoRequestId,
  data,
  onReload,
}: {
  demoRequestId: number;
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const demo = data.entitlement.demoTrial;
  const dates = demo?.demoDatesCompleted ?? [];
  const [busy, setBusy] = React.useState(false);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  const mutate = async (
    action: 'add_demo_date' | 'remove_demo_date' | 'set_demo_dates' | 'set_demo_days',
    extra: { demoDate?: string; demoDates?: string[]; demoDays?: number },
  ) => {
    setBusy(true);
    try {
      const res = await updateSmartTrackingEntitlement(demoRequestId, action, extra);
      showMessage({ message: res.message, type: 'success' });
      if (action === 'set_demo_dates')
        setPickerOpen(false);
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.subSection}>
      <View style={styles.subHead}>
        <Text style={styles.subTitle}>{`Demo Period: ${demo?.demoDays ?? 2} day${(demo?.demoDays ?? 2) > 1 ? 's' : ''} (${dates.length} marked)`}</Text>
        <View style={styles.demoTargetRow}>
          {[1, 2, 3].map(d => (
            <Pressable
              key={d}
              style={[styles.miniTargetChip, (demo?.demoDays ?? 2) === d && styles.miniTargetChipOn]}
              disabled={busy}
              onPress={() => void mutate('set_demo_days', { demoDays: d })}
            >
              <Text style={[styles.miniTargetText, (demo?.demoDays ?? 2) === d && styles.miniTargetTextOn]}>{`${d}d`}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {dates.length > 0
        ? (
            <View style={styles.demoChipRow}>
              {dates.map(d => (
                <Pressable key={d} style={styles.demoDateChip} disabled={busy} onPress={() => void mutate('remove_demo_date', { demoDate: d })}>
                  <Text style={styles.demoDateText}>{fmtShortDay(d)}</Text>
                  <Close color="#0F766E" size={11} />
                </Pressable>
              ))}
            </View>
          )
        : <Text style={styles.helperText}>Select past or upcoming demo dates (gaps can be edited anytime).</Text>}

      <View style={styles.demoQuickRow}>
        <Pressable style={styles.quickAddBtn} disabled={busy} onPress={() => void mutate('add_demo_date', { demoDate: isoDayOffset(0) })}>
          <Text style={styles.quickAddText}>+ Today</Text>
        </Pressable>
        <Pressable style={styles.calendarOpenBtn} onPress={() => setPickerOpen(true)}>
          <CalendarIcon color="#0F766E" size={13} />
          <Text style={styles.calendarOpenText}>{dates.length > 0 ? 'Edit Dates' : 'Pick Demo Dates'}</Text>
        </Pressable>
      </View>

      <CalendarPickerModal
        visible={pickerOpen}
        mode="multi"
        title="Select Demo Dates"
        selectedDates={dates}
        targetCount={demo?.demoDays ?? 2}
        accentColor="#0F766E"
        busy={busy}
        onSaveMulti={nextDates => void mutate('set_demo_dates', { demoDates: nextDates })}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

function StudyStartEditor({
  demoRequestId,
  currentStart,
  onReload,
}: {
  demoRequestId: number;
  currentStart: string | null;
  onReload: () => Promise<void>;
}) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const saveDate = async (dateStr: string) => {
    setBusy(true);
    try {
      const res = await updateSmartTrackingEntitlement(demoRequestId, 'set_study_start_date', { classStartedAt: dateStr.trim() });
      showMessage({ message: res.message, type: 'success' });
      setPickerOpen(false);
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.subSection}>
      <View style={styles.subHead}>
        <Text style={styles.subTitle}>
          {currentStart ? `Actual Study Start: ${fmtShortDay(currentStart)}` : 'Actual Study Start Date'}
        </Text>
        <Pressable style={styles.calendarOpenBtn} onPress={() => setPickerOpen(true)}>
          <CalendarIcon color="#0B69A3" size={13} />
          <Text style={[styles.calendarOpenText, { color: '#0B69A3' }]}>
            {currentStart ? 'Change' : 'Pick Date'}
          </Text>
        </Pressable>
      </View>

      <Text style={styles.helperText}>
        {currentStart
          ? `Payment cycle repeats on ${ordinalDay(currentStart)}.`
          : 'Pick the actual date regular classes started — that date becomes the monthly payment cycle.'}
      </Text>

      <CalendarPickerModal
        visible={pickerOpen}
        mode="single"
        title="Pick Study Start Date"
        selectedDates={currentStart ? [currentStart.slice(0, 10)] : [isoDayOffset(0)]}
        accentColor="#0B69A3"
        busy={busy}
        onSelectSingle={dateKey => void saveDate(dateKey)}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

function CycleVisualCard({
  demoRequestId,
  data,
  onReload,
}: {
  demoRequestId: number;
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const ent = data.entitlement;
  const cycle = ent.billingCycle;
  const startRaw = data.tuition.classStartedAt || null;
  const nextDueRaw = startRaw ? (cycle?.nextDueDate || addMonthsIso(startRaw, 1)) : null;
  const futureDueRaw = nextDueRaw ? addMonthsIso(nextDueRaw, 1) : null;

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Study Cycle & Timeline</Text>
        <View style={styles.cyclePill}>
          <CalendarIcon color="#0B69A3" size={12} />
          <Text style={styles.cyclePillText}>{startRaw ? ordinalDay(nextDueRaw || startRaw) : 'Start Date Pending'}</Text>
        </View>
      </View>

      {/* Monthly billing cycle timeline: Started -> Next Due -> Future (dotted) */}
      <View style={styles.stepper}>
        <View style={styles.stepCol}>
          <View style={[styles.stepDot, startRaw ? styles.stepDone : undefined]}>
            {startRaw ? <Text style={styles.stepCheck}>✓</Text> : null}
          </View>
          <Text style={styles.stepLabel}>Started</Text>
          <Text style={styles.stepVal}>{startRaw ? fmtShortDay(startRaw) : 'Not set'}</Text>
        </View>
        <View style={[styles.stepLine, startRaw ? styles.stepLineDone : undefined]} />
        <View style={styles.stepCol}>
          <View style={[styles.stepDot, startRaw ? styles.stepActive : undefined]}>
            {startRaw ? <View style={styles.stepInnerDot} /> : null}
          </View>
          <Text style={styles.stepLabel}>Next Due</Text>
          <Text style={styles.stepVal}>{nextDueRaw ? fmtShortDay(nextDueRaw) : 'Pending'}</Text>
        </View>
        <View style={styles.stepLineDashed} />
        <View style={styles.stepCol}>
          <View style={styles.stepDotFuture} />
          <Text style={[styles.stepLabel, styles.stepFutureText]}>Next Month</Text>
          <Text style={[styles.stepVal, styles.stepFutureText]}>
            {futureDueRaw ? fmtShortDay(futureDueRaw) : 'Future'}
          </Text>
        </View>
      </View>

      <ClassTimingSection demoRequestId={demoRequestId} preferredSlot={data.tuition.preferredSlot} onReload={onReload} />
      <DemoVisitsSection demoRequestId={demoRequestId} data={data} onReload={onReload} />
      <StudyStartEditor demoRequestId={demoRequestId} currentStart={startRaw} onReload={onReload} />
    </View>
  );
}

function PaymentQrCard({ data, onManage }: { data: SmartTrackingOverview; onManage: () => void }) {
  const [zoomOpen, setZoomOpen] = React.useState(false);
  const qr = data.entitlement.teacherDirectQr;

  const handleShareUpi = async () => {
    if (!qr)
      return;
    const msg = [
      `Direct Tuition Fee Payment (${data.tuition.studentName})`,
      qr.accountHolderName ? `Name: ${qr.accountHolderName}` : '',
      qr.upiId ? `UPI ID: ${qr.upiId}` : '',
      qr.bankName ? `Bank: ${qr.bankName}${qr.ifscCode ? ` (${qr.ifscCode})` : ''}` : '',
    ].filter(Boolean).join('\n');
    await Share.share({ message: msg }).catch(() => undefined);
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Direct Payment QR</Text>
        <View style={styles.directBadge}>
          <Text style={styles.directBadgeText}>No Razorpay</Text>
        </View>
      </View>

      {qr
        ? (
            <View style={styles.qrRow}>
              {qr.qrCodeUrl
                ? (
                    <Pressable onPress={() => setZoomOpen(true)} style={styles.qrThumbWrap}>
                      <Image source={{ uri: qr.qrCodeUrl }} style={styles.qrThumb} resizeMode="contain" />
                      <Text style={styles.qrTapHint}>Tap to zoom</Text>
                    </Pressable>
                  )
                : null}
              <View style={{ flex: 1, gap: 4 }}>
                {qr.accountHolderName ? <Text style={styles.qrName}>{qr.accountHolderName}</Text> : null}
                {qr.upiId ? <Text style={styles.qrMeta}>{qr.upiId}</Text> : null}
                {qr.bankName ? <Text style={styles.qrMeta}>{`${qr.bankName}${qr.ifscCode ? ` · ${qr.ifscCode}` : ''}`}</Text> : null}
                <Pressable style={styles.shareChip} onPress={() => void handleShareUpi()}>
                  <ShareIcon color="#0F766E" size={12} />
                  <Text style={styles.shareChipText}>Share Details</Text>
                </Pressable>
              </View>
            </View>
          )
        : (
            <View style={styles.qrEmpty}>
              <Text style={styles.qrEmptyText}>Add your QR / UPI / Bank details so parents can pay you directly inside the app.</Text>
            </View>
          )}

      <Pressable style={styles.manageBtn} onPress={onManage}>
        <Text style={styles.manageBtnText}>{qr ? 'Manage Payment QR & UPI' : 'Add Payment QR / UPI'}</Text>
        <ChevronRight size={15} color="#0F766E" />
      </Pressable>

      <Modal visible={zoomOpen} transparent animationType="fade" onRequestClose={() => setZoomOpen(false)}>
        <Pressable style={styles.modalBg} onPress={() => setZoomOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Payment QR Code</Text>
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

export function BasePlanDetailView({
  demoRequestId,
  data,
  onReload,
}: {
  demoRequestId: number;
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const router = useRouter();
  const ent = data.entitlement;
  const baseFee = ent.baseMonthlyFee || data.tuition.agreedMonthlyFee || 0;
  const isAlreadySmart = ent.trackingMode === 'smart' || ent.enabled;

  return (
    <View style={styles.wrap}>
      <StudentHeroCard tuition={data.tuition} baseFee={baseFee} isTeacher={data.role === 'teacher'} isSmartPending={isAlreadySmart && !ent.enabled} />
      <CycleVisualCard demoRequestId={demoRequestId} data={data} onReload={onReload} />
      <PaymentQrCard data={data} onManage={() => router.push('/(app)/payment-details' as any)} />
      {!isAlreadySmart
        ? <SmartModeSwitchCard demoRequestId={demoRequestId} role={data.role} entitlement={ent} onReload={onReload} />
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 11, paddingBottom: 16 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#101D36', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
  heroNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroName: { fontSize: 16, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  planBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  planBadgeText: { fontSize: 9.5, fontWeight: '800', color: '#475569', letterSpacing: 0.4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  chip: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#CCFBF1', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  chipText: { fontSize: 11, fontWeight: '600', color: '#0F766E' },
  feeBadge: { alignItems: 'flex-end', paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: '#E2E8F0' },
  feeAmount: { fontSize: 16, fontWeight: '800', color: '#0F766E' },
  feeSub: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  heroMetaBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, fontWeight: '600', color: '#334155' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 12,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  cyclePill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  cyclePillText: { fontSize: 10.5, fontWeight: '700', color: '#0B69A3' },

  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  stepCol: { alignItems: 'center', gap: 3, width: 68 },
  stepDot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  stepDone: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  stepActive: { borderColor: '#0B69A3', backgroundColor: '#E0F2FE' },
  stepInnerDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0B69A3' },
  stepCheck: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  stepLine: { flex: 1, height: 2, backgroundColor: '#E2E8F0', marginBottom: 28 },
  stepLineDone: { backgroundColor: '#0F766E' },
  stepLineDashed: { flex: 1, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#CBD5E1', marginBottom: 28 },
  stepDotFuture: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderStyle: 'dashed', borderColor: '#94A3B8', backgroundColor: '#F8FAFC' },
  stepFutureText: { color: '#94A3B8' },
  stepLabel: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  stepVal: { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },

  subSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 11,
    gap: 8,
  },
  subHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  subTitle: { fontSize: 12, fontWeight: '700', color: '#0F172A', flexShrink: 1 },
  helperText: { fontSize: 11.5, color: '#64748B', lineHeight: 16 },
  demoTargetRow: { flexDirection: 'row', gap: 4 },
  miniTargetChip: { paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 6, backgroundColor: '#E2E8F0' },
  miniTargetChipOn: { backgroundColor: '#0F766E' },
  miniTargetText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  miniTargetTextOn: { color: '#FFFFFF' },
  demoChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  demoDateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#CCFBF1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  demoDateText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  demoQuickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quickAddBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  quickAddText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  calendarOpenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  calendarOpenText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },

  directBadge: { backgroundColor: '#F0FDFA', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  directBadgeText: { fontSize: 10, fontWeight: '800', color: '#0F766E' },
  qrRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  qrThumbWrap: { alignItems: 'center', gap: 3 },
  qrThumb: { width: 74, height: 74, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  qrTapHint: { fontSize: 9.5, fontWeight: '600', color: '#0F766E' },
  qrName: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  qrMeta: { fontSize: 12, color: '#475569', fontWeight: '500' },
  shareChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: '#CCFBF1' },
  shareChipText: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  qrEmpty: { backgroundColor: '#F8FAFC', borderRadius: 11, padding: 11, borderWidth: 1, borderColor: '#E2E8F0' },
  qrEmptyText: { fontSize: 12, color: '#64748B', lineHeight: 17 },
  manageBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 10 },
  manageBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0F766E' },

  modalBg: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 320, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, alignItems: 'center', gap: 12 },
  modalHead: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  qrLarge: { width: 220, height: 220, borderRadius: 12, backgroundColor: '#F8FAFC' },
  qrLargeUpi: { fontSize: 13, fontWeight: '700', color: '#334155' },

  offerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 11, borderWidth: 1, borderColor: '#E2E8F0' },
  offerRowOn: { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' },
  offerTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  offerSub: { fontSize: 11.5, color: '#64748B' },
  switchTrack: { width: 42, height: 24, borderRadius: 12, backgroundColor: '#CBD5E1', padding: 2, justifyContent: 'center' },
  switchTrackOn: { backgroundColor: '#0F766E', alignItems: 'flex-end' },
  switchThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  switchThumbOn: { backgroundColor: '#FFFFFF' },
  upgradeBtn: { backgroundColor: '#0F766E', borderRadius: 11, paddingVertical: 11.5, alignItems: 'center' },
  upgradeBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
});
