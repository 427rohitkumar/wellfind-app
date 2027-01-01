import type { TeacherDemoRequest } from './requests-data';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Phone } from '@/components/ui/icons';
import { NavigateMapsButton } from '@/components/wf/google-maps-nav';
import { useRequestBadgeStore } from '@/features/notifications/request-badge-store';
import { client, getErrorMessage } from '@/lib/api/client';
import { formatDistance } from '@/lib/format-distance';
import { RequestDistanceMap } from './request-distance-map';
import { SAMPLE_PREVIEW_REQUESTS } from './requests-data';

function getContactPhone(item: TeacherDemoRequest): string {
  return (item.requirement?.phoneNumber || item.parentUser?.phoneNumber || item.parentUser?.phone || '').trim();
}

type AccountAgeBadge = {
  label: string;
  bg: string;
  text: string;
  border: string;
};

function getAccountAgeBadge(item: TeacherDemoRequest): AccountAgeBadge | null {
  const iso = item.accountCreatedAt || item.parentUser?.createdAt || item.requirement?.createdAt;
  if (!iso)
    return null;
  const createdMs = Date.parse(iso);
  if (!Number.isFinite(createdMs))
    return null;
  const ageDays = (Date.now() - createdMs) / 86_400_000;
  if (ageDays < 30)
    return { label: 'New', bg: '#DBEAFE', text: '#1D4ED8', border: '#BFDBFE' };
  if (ageDays >= 365)
    return { label: 'One Year Old', bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
  if (ageDays >= 180)
    return { label: 'Six Month Old', bg: '#F1F5F9', text: '#475569', border: '#CBD5E1' };
  return null;
}

function callRequester(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) {
    showMessage({ message: 'Phone number is not available for this request.', type: 'warning' });
    return;
  }
  void Linking.openURL(`tel:${digits}`).catch(() => {
    showMessage({ message: 'Could not open phone dialer.', type: 'danger' });
  });
}

function DetailRow({ label, value, sub, highlight }: { label: string; value?: string | null; sub?: string | null; highlight?: boolean }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <View style={styles.infoValueCol}>
        <Text style={[styles.infoValue, highlight && styles.infoValueHighlight]}>{value || '—'}</Text>
        {sub ? <Text style={styles.infoSub}>{sub}</Text> : null}
      </View>
    </View>
  );
}

type DetailContentProps = {
  item: TeacherDemoRequest;
  busy: boolean;
  onRespond: (action: 'accept' | 'decline') => void;
  onConfirmBooking: (action: 'confirm' | 'decline', agreedMonthlyFee?: number) => void;
};

function formatBaseFeeSummary(item: TeacherDemoRequest): string | null {
  if (item.baseMonthlyFee == null)
    return null;
  if (item.saasAddonFee && item.saasAddonFee > 0 && item.suggestedMonthlyFee != null)
    return `₹${item.baseMonthlyFee.toLocaleString('en-IN')} + ₹${item.saasAddonFee} SaaS = ₹${item.suggestedMonthlyFee.toLocaleString('en-IN')}/mo`;
  return `₹${item.baseMonthlyFee.toLocaleString('en-IN')}/mo`;
}

function getFeeDiffHint(numericFee: number, baseRef: number | null): { text: string; color: string } | null {
  if (!numericFee || !baseRef || baseRef <= 0)
    return null;
  const diff = numericFee - baseRef;
  if (diff === 0)
    return { text: 'Matches your base rate ✓', color: '#15803D' };
  if (numericFee < baseRef * 0.4)
    return { text: `Double-check amount — ₹${Math.abs(diff).toLocaleString('en-IN')} below base`, color: '#DC2626' };
  if (diff < 0)
    return { text: `₹${Math.abs(diff).toLocaleString('en-IN')} below your base`, color: '#B45309' };
  return { text: `₹${diff.toLocaleString('en-IN')} above your base`, color: '#0F766E' };
}

function BookingConfirmationSection({
  item,
  busy,
  onConfirmBooking,
}: {
  item: TeacherDemoRequest;
  busy: boolean;
  onConfirmBooking: (action: 'confirm' | 'decline', agreedMonthlyFee?: number) => void;
}) {
  const router = useRouter();
  const defaultFee = item.agreedMonthlyFee || item.suggestedMonthlyFee || item.baseMonthlyFee || 0;
  const [feeInput, setFeeInput] = React.useState(defaultFee > 0 ? String(defaultFee) : '');
  const numericFee = Number(feeInput.replace(/\D/g, ''));
  const who = item.requesterType === 'Student' ? 'student' : 'parent';
  const Who = item.requesterType === 'Student' ? 'Student' : 'Parent';

  if (item.bookingStatus === 'parent_booked') {
    const breakdown = formatBaseFeeSummary(item);
    return (
      <View style={styles.bookingCard}>
        <Text style={styles.bookingTitle}>{`${Who} Booked You!`}</Text>
        <Text style={styles.bookingSub}>
          Finalize the monthly fee agreed after your conversation (you can adjust up or down from your base rate).
        </Text>
        {breakdown ? <Text style={styles.feeHint}>{`Default base: ${breakdown}`}</Text> : null}
        <View style={styles.feeInputWrap}>
          <Text style={styles.feePrefix}>₹</Text>
          <TextInput
            style={styles.feeInput}
            value={feeInput}
            onChangeText={t => setFeeInput(t.replace(/\D/g, ''))}
            placeholder="e.g. 3500"
            placeholderTextColor="#94A3B8"
            keyboardType="number-pad"
          />
          <Text style={styles.feeSuffix}>/ month</Text>
        </View>
        {getFeeDiffHint(numericFee, item.suggestedMonthlyFee || item.baseMonthlyFee || null)
          ? (() => {
              const hint = getFeeDiffHint(numericFee, item.suggestedMonthlyFee || item.baseMonthlyFee || null)!;
              return <Text style={{ fontSize: 11.5, fontWeight: '700', color: hint.color }}>{hint.text}</Text>;
            })()
          : null}
        <View style={styles.actions}>
          <Pressable style={styles.declineBtn} disabled={busy} onPress={() => onConfirmBooking('decline')}>
            <Text style={styles.declineText}>Decline</Text>
          </Pressable>
          <Pressable
            style={[styles.acceptBtn, (!numericFee || busy) && { opacity: 0.6 }]}
            disabled={busy}
            onPress={() => {
              if (!numericFee || numericFee <= 0) {
                showMessage({ message: 'Please enter the finalized monthly fee amount.', type: 'warning' });
                return;
              }
              onConfirmBooking('confirm', numericFee);
            }}
          >
            <Text style={styles.acceptText}>Confirm &amp; Start</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  if (item.bookingStatus === 'confirmed') {
    const isSmartPlan = item.trackingMode === 'smart';
    const feeTxt = item.agreedMonthlyFee ? `₹${item.agreedMonthlyFee.toLocaleString('en-IN')}/mo` : null;
    return (
      <View style={styles.confirmedCard}>
        <View style={styles.confirmedHeaderRow}>
          <View style={styles.confirmedIconCircle}>
            <Text style={styles.confirmedIconCheck}>✓</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.confirmedTitle}>Tuition Confirmed</Text>
            <Text style={styles.confirmedPlanSub}>
              {isSmartPlan ? 'Smart Tracking Plan' : 'Base Plan · Direct Payment'}
            </Text>
          </View>
          {feeTxt
            ? (
                <View style={styles.confirmedFeePill}>
                  <Text style={styles.confirmedFeePillText}>{feeTxt}</Text>
                </View>
              )
            : null}
        </View>

        {item.agreedMonthlyFee
          ? (
              <View style={[styles.feeStatusBar, item.parentFeeConfirmed ? styles.feeStatusBarDone : styles.feeStatusBarWait]}>
                <View style={[styles.feeStatusDot, { backgroundColor: item.parentFeeConfirmed ? '#16A34A' : '#D97706' }]} />
                <Text style={item.parentFeeConfirmed ? styles.feeConfirmedSub : styles.feePendingSub}>
                  {item.parentFeeConfirmed
                    ? `Fee confirmed by ${who} · Ready for regular classes`
                    : `Waiting for ${who} to confirm this final monthly fee`}
                </Text>
              </View>
            )
          : null}

        <Pressable
          style={({ pressed }) => [styles.openTrackingBtn, pressed && { opacity: 0.9 }]}
          onPress={() => router.push(`/(app)/tracking/${item.id}` as any)}
        >
          <Text style={styles.openTrackingBtnText}>
            {isSmartPlan ? 'Open Smart Tracking →' : 'Open Student Details →'}
          </Text>
        </Pressable>
      </View>
    );
  }
  return null;
}

const PARENT_ICON = require('../../../assets/parents-with-child.png');
const STUDENT_ICON = require('../../../assets/student-with-book.png');

function RequestDetailContent({ item, busy, onRespond, onConfirmBooking }: DetailContentProps) {
  const isAccepted = item.status === 'accepted';
  const isDeclined = item.status === 'declined';
  const ageBadge = getAccountAgeBadge(item);

  const fallbackImg = item.requesterType === 'Student' ? STUDENT_ICON : PARENT_ICON;

  return (
    <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <RequestDistanceMap item={item} />

      <View style={styles.card}>
        <View style={styles.topRow}>
          <Image
            source={item.parentUser?.avatarUrl ? { uri: item.parentUser.avatarUrl } : fallbackImg}
            style={styles.avatarImg}
          />
          <View style={{ flex: 1 }}>
            {ageBadge
              ? (
                  <View style={[styles.agePill, { backgroundColor: ageBadge.bg, borderColor: ageBadge.border }]}>
                    <Text style={[styles.agePillText, { color: ageBadge.text }]}>{ageBadge.label}</Text>
                  </View>
                )
              : null}
            <Text style={styles.name}>{item.requirement?.name || 'Parent'}</Text>
            <View style={styles.metaRow}>
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>{item.requesterType || 'Parent'}</Text>
              </View>
              {item.distanceKm != null
                ? <Text style={styles.sub}>{`${formatDistance(item.distanceKm)} away`}</Text>
                : null}
            </View>
          </View>
          <View style={[styles.badge, isAccepted && styles.badgeAccepted, isDeclined && styles.badgeDeclined]}>
            <Text style={[styles.badgeText, isAccepted && styles.badgeTextAccepted, isDeclined && styles.badgeTextDeclined]}>
              {item.status.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionHeading}>Tuition Requirements</Text>
        <DetailRow label="Class" value={item.requirement?.studentClass} />
        <DetailRow label="Board" value={item.requirement?.board} />
        <DetailRow label="Subjects" value={item.subjects} />
        <DetailRow label={item.requesterType === 'Student' ? 'Student Budget (Est.)' : 'Parent Budget (Est.)'} value={item.requirement?.budgetRange?.replace(/\s*\/\s*month/i, '/mo')} />
        <DetailRow label="Your Base Fee" value={item.baseMonthlyFee != null ? `₹${(item.suggestedMonthlyFee ?? item.baseMonthlyFee).toLocaleString('en-IN')}/mo` : null} sub={item.baseMonthlyFee != null && item.saasAddonFee ? `₹${item.baseMonthlyFee.toLocaleString('en-IN')} + ₹${item.saasAddonFee} Smart Tracking` : null} highlight={item.baseMonthlyFee != null} />
        {item.agreedMonthlyFee
          ? <DetailRow label="Finalized Monthly Fee" value={`₹${item.agreedMonthlyFee.toLocaleString('en-IN')}/mo`} highlight />
          : null}
        <DetailRow label="Preferred Timing" value={item.preferredSlot} />
        <DetailRow label="Area / Locality" value={item.requirement?.locality} />
        {item.notes
          ? (
              <View style={styles.notesBlock}>
                <Text style={styles.notesLabel}>Additional Notes</Text>
                <Text style={styles.notesText}>{item.notes}</Text>
              </View>
            )
          : null}
      </View>

      {item.status === 'pending'
        ? (
            <View style={styles.actions}>
              <Pressable style={styles.declineBtn} disabled={busy} onPress={() => onRespond('decline')}>
                <Text style={styles.declineText}>Decline</Text>
              </Pressable>
              <Pressable style={styles.acceptBtn} disabled={busy} onPress={() => onRespond('accept')}>
                <Text style={styles.acceptText}>Accept Demo</Text>
              </Pressable>
            </View>
          )
        : null}

      {isAccepted
        ? (
            <>
              <BookingConfirmationSection
                key={`${item.id}-${item.bookingStatus}-${item.agreedMonthlyFee ?? 0}`}
                item={item}
                busy={busy}
                onConfirmBooking={onConfirmBooking}
              />
              {item.requirementCoords
                ? (
                    <NavigateMapsButton
                      origin={item.teacherCoords}
                      destination={item.requirementCoords}
                      label="Open Directions in Google Maps"
                    />
                  )
                : null}
              <View style={styles.acceptedActions}>
                <Pressable style={styles.rejectAcceptedBtn} disabled={busy} onPress={() => onRespond('decline')}>
                  <Text style={styles.rejectAcceptedText}>Reject Request</Text>
                </Pressable>
                <Pressable style={styles.callBtn} onPress={() => callRequester(getContactPhone(item))}>
                  <Phone size={18} color="#FFFFFF" />
                  <Text style={styles.acceptText}>
                    {`Call ${item.requesterType === 'Student' ? 'Student' : 'Parent'}`}
                  </Text>
                </Pressable>
              </View>
            </>
          )
        : null}
    </ScrollView>
  );
}

export function TeacherRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const numId = Number(id);
  const markTeacherRequestSeen = useRequestBadgeStore(s => s.markTeacherRequestSeen);
  React.useEffect(() => {
    if (id)
      markTeacherRequestSeen(id);
  }, [id, markTeacherRequestSeen]);
  const [item, setItem] = React.useState<TeacherDemoRequest | null>(() =>
    SAMPLE_PREVIEW_REQUESTS.find(r => r.id === numId) ?? null,
  );
  const [loading, setLoading] = React.useState(() => numId >= 0 && !SAMPLE_PREVIEW_REQUESTS.some(r => r.id === numId));
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (numId < 0)
      return;
    let active = true;
    client.get<{ requests: TeacherDemoRequest[] }>('/api/teachers/me/demo-requests')
      .then(({ data }) => {
        if (!active)
          return;
        const found = (data.requests ?? []).find(r => r.id === numId) ?? null;
        setItem(found);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active)
          setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [numId]);

  const respond = async (action: 'accept' | 'decline') => {
    if (!item)
      return;
    if (item.isPreview) {
      setItem({ ...item, status: action === 'accept' ? 'accepted' : 'declined' });
      showMessage({
        message: action === 'accept' ? 'Sample demo request accepted!' : 'Sample request declined.',
        type: action === 'accept' ? 'success' : 'info',
      });
      return;
    }
    setBusy(true);
    try {
      const { data } = await client.post<{ message: string; request?: TeacherDemoRequest }>(`/api/teachers/me/demo-requests/${item.id}/respond`, {
        action,
      });
      setItem(data.request ?? { ...item, status: action === 'accept' ? 'accepted' : 'declined' });
      showMessage({ message: data.message, type: 'success' });
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const confirmBooking = async (action: 'confirm' | 'decline', agreedMonthlyFee?: number) => {
    if (!item)
      return;
    setBusy(true);
    try {
      const body = action === 'confirm' && agreedMonthlyFee ? { action, agreedMonthlyFee } : { action };
      const { data } = await client.post<{ message: string; request?: TeacherDemoRequest }>(`/api/teachers/me/demo-requests/${item.id}/confirm`, body);
      setItem(data.request ?? { ...item, bookingStatus: action === 'confirm' ? 'confirmed' : 'declined', ...(action === 'confirm' && agreedMonthlyFee ? { agreedMonthlyFee, parentFeeConfirmed: false } : {}) });
      const who = item.requesterType === 'Student' ? 'student' : 'parent';
      const summary = action === 'confirm' && agreedMonthlyFee
        ? `₹${agreedMonthlyFee.toLocaleString('en-IN')}/mo sent to ${who} for confirmation.`
        : data.message;
      showMessage({ message: summary, type: action === 'confirm' ? 'success' : 'info' });
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const headerTitle = Number.isFinite(numId) ? `Request #${Math.abs(numId)}` : 'Request Details';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: headerTitle,
          headerStyle: { backgroundColor: '#101D36' },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '800', fontSize: 17 },
          headerShadowVisible: false,
        }}
      />

      {loading
        ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#0D9488" />
            </View>
          )
        : !item
            ? (
                <View style={styles.center}>
                  <Text style={styles.emptyText}>Request not found.</Text>
                </View>
              )
            : <RequestDetailContent item={item} busy={busy} onRespond={action => void respond(action)} onConfirmBooking={(action, fee) => void confirmBooking(action, fee)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyText: { color: '#64748B', fontSize: 14, fontWeight: '600' },
  body: { padding: 16, gap: 14, paddingBottom: 24 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarImg: {
    width: 50,
    height: 50,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  agePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: 4,
  },
  agePillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.3 },
  name: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  rolePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rolePillText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  sub: { fontSize: 12.5, color: '#0D9488', fontWeight: '700' },
  badge: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeAccepted: { backgroundColor: '#CCFBF1' },
  badgeDeclined: { backgroundColor: '#FEE2E2' },
  badgeText: { fontSize: 10.5, fontWeight: '800', color: '#B45309' },
  badgeTextAccepted: { color: '#0F766E' },
  badgeTextDeclined: { color: '#B91C1C' },
  sectionHeading: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8.5,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  infoLabel: { fontSize: 12, color: '#64748B', fontWeight: '500', flexShrink: 0 },
  infoValueCol: { flex: 1, alignItems: 'flex-end', gap: 1 },
  infoValue: { fontSize: 12, color: '#0F172A', fontWeight: '700', textAlign: 'right' },
  infoValueHighlight: { color: '#0D9488', fontWeight: '800' },
  infoSub: { fontSize: 10, color: '#64748B', fontWeight: '500', textAlign: 'right' },
  notesBlock: {
    marginTop: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  notesLabel: { fontSize: 12, color: '#64748B', fontWeight: '700' },
  notesText: { fontSize: 13, color: '#334155', lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  declineBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: { color: '#475569', fontWeight: '700', fontSize: 14 },
  acceptBtn: {
    flex: 1.3,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  acceptedActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  callBtn: {
    flex: 1.3,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#0D9488',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rejectAcceptedBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectAcceptedText: { color: '#B91C1C', fontWeight: '700', fontSize: 14 },
  bookingCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    gap: 8,
  },
  bookingTitle: { color: '#92400E', fontSize: 16, fontWeight: '800' },
  bookingSub: { color: '#78350F', fontSize: 13, lineHeight: 18 },
  feeHint: { color: '#0F766E', fontSize: 12, fontWeight: '700', backgroundColor: '#F0FDFA', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  feeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#0D9488',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 6,
  },
  feePrefix: { fontSize: 16, fontWeight: '800', color: '#0F766E' },
  feeInput: { flex: 1, fontSize: 16, fontWeight: '800', color: '#0F172A' },
  feeSuffix: { fontSize: 12.5, fontWeight: '600', color: '#64748B' },
  confirmedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    gap: 11,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  confirmedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  confirmedIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedIconCheck: { color: '#15803D', fontSize: 17, fontWeight: '900' },
  confirmedTitle: { color: '#0F172A', fontSize: 15, fontWeight: '800' },
  confirmedPlanSub: { color: '#64748B', fontSize: 11.5, fontWeight: '600' },
  confirmedFeePill: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  confirmedFeePillText: { color: '#0F766E', fontSize: 13, fontWeight: '800' },
  feeStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  feeStatusBarDone: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  feeStatusBarWait: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  feeStatusDot: { width: 8, height: 8, borderRadius: 999 },
  feeConfirmedSub: { color: '#166534', fontSize: 12, fontWeight: '700', flex: 1 },
  feePendingSub: { color: '#92400E', fontSize: 12, fontWeight: '700', flex: 1 },
  openTrackingBtn: {
    backgroundColor: '#0F766E',
    borderRadius: 12,
    paddingVertical: 12.5,
    alignItems: 'center',
  },
  openTrackingBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
