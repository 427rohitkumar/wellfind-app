import type { DemoRequestItem, MapTeacherItem } from './api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ArrowLeft, CheckCircle, ClipboardList, ShieldCheck, TrendingUp } from '@/components/ui/icons';
import { getDefaultTeacherAvatar, UNVERIFY_TICK_ICON, VERIFY_TICK_ICON } from '@/features/teacher/teacher-avatar';
import { getErrorMessage } from '@/lib/api/client';
import { formatDistance } from '@/lib/format-distance';
import { createParentDemoRequest, fetchParentDemoRequests } from './api';
import { SampleVideoCard } from './components/sample-video-card';
import { TeacherReviewsCard } from './components/teacher-reviews-card';

function scheduleLabel(val: string | null) {
  if (val === 'mon_fri')
    return 'Mon – Fri';
  if (val === 'mon_sat')
    return 'Mon – Sat';
  if (val === 'mon_sun')
    return 'Mon – Sun';
  if (val === 'alternate')
    return 'Alternate Days';
  return 'Mon – Sat';
}

function reqStatusLabel(existingReq?: DemoRequestItem) {
  if (!existingReq)
    return null;
  if (existingReq.bookingStatus === 'confirmed')
    return 'Your Tutor ✓';
  if (existingReq.bookingStatus === 'parent_booked')
    return 'Booked (Pending Teacher)';
  if (existingReq.status === 'accepted')
    return 'Demo Accepted ✓';
  return 'Demo Requested ✓';
}

function DetailMetricsRow({ teacher }: { teacher: MapTeacherItem }) {
  const rating = teacher.ratingAvg && teacher.ratingAvg > 0
    ? `${teacher.ratingAvg.toFixed(1)} (${teacher.reviewCount ?? 0})`
    : 'New';
  const attendance = teacher.attendancePercent ?? 100;

  return (
    <View style={styles.metricsRow}>
      <View style={[styles.metricPill, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
        <Text style={[styles.metricVal, { color: '#B45309' }]}>
          <Text style={{ color: '#F59E0B' }}>★ </Text>
          {rating}
        </Text>
        <Text style={[styles.metricLbl, { color: '#92400E' }]}>Rating</Text>
      </View>
      <View style={styles.metricPill}>
        <Text style={styles.metricVal}>{`${attendance}%`}</Text>
        <Text style={styles.metricLbl}>Attendance</Text>
      </View>
      <View style={styles.metricPill}>
        <Text style={styles.metricVal}>{teacher.reliabilityLabel || 'Reliable'}</Text>
        <Text style={styles.metricLbl}>Reliability</Text>
      </View>
    </View>
  );
}

function formatExperience(raw?: string | null) {
  const s = String(raw ?? '').trim();
  if (!s)
    return 'Fresher';
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return `${n} Year${n === 1 ? '' : 's'}`;
  }
  return s;
}

function formatClassesSummary(raw?: string | null): { rangeText: string | null; chips: string[] } {
  if (!raw)
    return { rangeText: null, chips: [] };
  const parts = raw.split(',').map(p => p.trim()).filter(Boolean);
  const nums = parts.map((p) => {
    const m = p.match(/^Class\s+(\d+)$/i);
    return m ? Number(m[1]) : null;
  });
  const allSequential = parts.length >= 4 && nums.every(n => n !== null)
    && (nums as number[]).every((n, i, arr) => i === 0 || n === arr[i - 1] + 1);
  if (allSequential)
    return { rangeText: `Class ${nums[0]} – Class ${nums[nums.length - 1]}`, chips: [] };
  return { rangeText: null, chips: parts };
}

function DetailRowsCard({ teacher, feeText }: { teacher: MapTeacherItem; feeText: string }) {
  const boards = (teacher.boards || '').split(',').map(b => b.trim()).filter(Boolean);
  const subjects = (teacher.primarySubject || 'All School Subjects').split(',').map(s => s.trim()).filter(Boolean);
  const classesInfo = formatClassesSummary(teacher.classLevels);
  const availabilityText = teacher.activeStudentsCount > 0
    ? `Teaching ${teacher.activeStudentsCount} active student${teacher.activeStudentsCount > 1 ? 's' : ''}`
    : 'Available for new students';

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Academic &amp; Tuition Details</Text>

      <View style={styles.tileGrid}>
        <View style={styles.tileBox}>
          <Text style={styles.tileLbl}>Qualification</Text>
          <Text style={styles.tileVal} numberOfLines={2}>{teacher.qualification || '—'}</Text>
        </View>
        <View style={styles.tileBox}>
          <Text style={styles.tileLbl}>Experience</Text>
          <Text style={styles.tileVal}>{formatExperience(teacher.experienceYears)}</Text>
        </View>
        <View style={styles.tileBox}>
          <Text style={styles.tileLbl}>Schedule</Text>
          <Text style={styles.tileVal}>{scheduleLabel(teacher.teachingSchedule)}</Text>
        </View>
        <View style={[styles.tileBox, styles.tileBoxFee]}>
          <Text style={styles.tileLbl}>Monthly Fee</Text>
          <Text style={[styles.tileVal, { color: '#0F766E' }]}>{feeText.replace('/month', '/mo')}</Text>
        </View>
      </View>

      <View style={subjects.length > 2 ? styles.chipSection : styles.chipTwoCol}>
        <View style={styles.chipColItem}>
          <Text style={styles.chipSectionLbl}>Subjects</Text>
          <View style={styles.pillRow}>
            {subjects.map(subj => (
              <View key={subj} style={styles.subjectPill}>
                <Text style={styles.subjectPillText}>{subj}</Text>
              </View>
            ))}
          </View>
        </View>
        {classesInfo.rangeText || classesInfo.chips.length > 0
          ? (
              <View style={styles.chipColItem}>
                <Text style={styles.chipSectionLbl}>Classes</Text>
                <View style={styles.pillRow}>
                  {classesInfo.rangeText
                    ? (
                        <View style={styles.infoChip}>
                          <Text style={styles.infoChipText}>{classesInfo.rangeText}</Text>
                        </View>
                      )
                    : classesInfo.chips.map(c => (
                        <View key={c} style={styles.infoChip}>
                          <Text style={styles.infoChipText}>{c}</Text>
                        </View>
                      ))}
                </View>
              </View>
            )
          : null}
      </View>

      {boards.length > 0
        ? (
            <View style={styles.boardsInlineRow}>
              <Text style={styles.chipSectionLbl}>Boards</Text>
              <View style={[styles.pillRow, { flex: 1 }]}>
                {boards.map(b => (
                  <View key={b} style={styles.boardChip}>
                    <Text style={styles.boardChipText}>{b}</Text>
                  </View>
                ))}
              </View>
            </View>
          )
        : null}

      <View style={styles.availStrip}>
        <View style={[styles.availDot, { backgroundColor: teacher.activeStudentsCount > 0 ? '#0B69A3' : '#16A34A' }]} />
        <Text style={styles.availText}>{availabilityText}</Text>
      </View>
    </View>
  );
}

// eslint-disable-next-line unused-imports/no-unused-vars
function SaasBenefitsCard({ saasOptIn }: { saasOptIn: boolean }) {
  if (!saasOptIn) {
    return (
      <View style={styles.leadInfoCard}>
        <View style={styles.saasHeader}>
          <Text style={styles.leadInfoTitle}>Smart Tracking • Not Enabled</Text>
          <View style={styles.lockedTag}>
            <Text style={styles.lockedTagText}>🔒 Basic Tuition</Text>
          </View>
        </View>
        <Text style={styles.leadInfoText}>
          This tutor teaches Basic Home Tuition. Live attendance, weekly tests &amp; study notes are not unlocked in your app.
        </Text>
      </View>
    );
  }

  const perks = [
    {
      key: 'att',
      title: 'Live Attendance',
      sub: 'Daily class check-in alerts',
      bg: '#DCFCE7',
      iconColor: '#15803D',
      Icon: CheckCircle,
    },
    {
      key: 'prog',
      title: 'Weekly Progress',
      sub: 'Test marks & growth chart',
      bg: '#E0F2FE',
      iconColor: '#0369A1',
      Icon: TrendingUp,
    },
    {
      key: 'notes',
      title: 'Homework & Notes',
      sub: 'Shared chapter PDFs in-app',
      bg: '#FEF3C7',
      iconColor: '#B45309',
      Icon: ClipboardList,
    },
    {
      key: 'trust',
      title: '100% Transparent',
      sub: 'Clear fees & class day count',
      bg: '#CCFBF1',
      iconColor: '#0F766E',
      Icon: ShieldCheck,
    },
  ];

  return (
    <View style={styles.saasCard}>
      <View style={styles.saasHeader}>
        <View style={styles.saasTitleCol}>
          <Text style={styles.saasTitle}>Smart Tracking Active</Text>
          <Text style={styles.saasSub}>Tests, progress reports &amp; notes unlocked for your child:</Text>
        </View>
        <View style={styles.saasTag}>
          <Text style={styles.saasTagText}>🔓 Unlocked</Text>
        </View>
      </View>
      <View style={styles.perksGrid}>
        {perks.map(({ key, title, sub, bg, iconColor, Icon }) => (
          <View key={key} style={styles.perkTile}>
            <View style={styles.perkTopRow}>
              <View style={[styles.perkIconBox, { backgroundColor: bg }]}>
                <Icon size={16} color={iconColor} />
              </View>
              <Text style={styles.perkUnlock}>✓ Active</Text>
            </View>
            <Text style={styles.perkTitle} numberOfLines={1}>{title}</Text>
            <Text style={styles.perkSub} numberOfLines={2}>{sub}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DetailBody({ teacher, feeText }: { teacher: MapTeacherItem; feeText: string }) {
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Image source={getDefaultTeacherAvatar(teacher.gender)} style={{ width: '100%', height: '100%' }} />
            </View>
            <View style={[styles.avatarTickBadge, !teacher.qualificationVerified && styles.avatarTickBadgeUnverified]}>
              <Image
                source={teacher.qualificationVerified ? VERIFY_TICK_ICON : UNVERIFY_TICK_ICON}
                style={styles.avatarTickImg}
                resizeMode="contain"
              />
            </View>
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.name}>{teacher.name}</Text>
            <Text style={styles.meta}>
              {`${formatDistance(teacher.distanceKm)} away • ${teacher.locality || 'Nearby'}`}
            </Text>
            <View style={styles.badgesRow}>
              {teacher.qualificationVerified
                ? (
                    <View style={styles.verifiedBadge}>
                      <Image source={VERIFY_TICK_ICON} style={{ width: 13, height: 13 }} />
                      <Text style={styles.verifiedText}>Verified Teacher</Text>
                    </View>
                  )
                : (
                    <View style={[styles.modeBadge, { backgroundColor: '#F1F5F9' }]}>
                      <Text style={[styles.modeText, { color: '#64748B' }]}>Not Verified Yet</Text>
                    </View>
                  )}
            </View>
          </View>
        </View>
        <DetailMetricsRow teacher={teacher} />
        {teacher.teachingHighlight
          ? <Text style={styles.bioText}>{teacher.teachingHighlight}</Text>
          : null}
      </View>

      <DetailRowsCard teacher={teacher} feeText={feeText} />

      <SampleVideoCard videoUrl={teacher.sampleVideoUrl} />

      <TeacherReviewsCard teacher={teacher} />
    </ScrollView>
  );
}

export function TeacherDetailScreen() {
  const router = useRouter();
  const { teacherJson } = useLocalSearchParams<{ id: string; teacherJson?: string }>();
  const teacher = React.useMemo<MapTeacherItem | null>(() => {
    if (!teacherJson)
      return null;
    try {
      return JSON.parse(teacherJson) as MapTeacherItem;
    }
    catch {
      return null;
    }
  }, [teacherJson]);

  const [requests, setRequests] = React.useState<DemoRequestItem[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [trackingMode, setTrackingMode] = React.useState<'basic' | 'smart'>('smart');

  React.useEffect(() => {
    fetchParentDemoRequests()
      .then(setRequests)
      .catch(() => undefined);
  }, []);

  if (!teacher) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <StatusBar style="light" backgroundColor="#101D36" />
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
            <ArrowLeft width={20} height={20} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.headerTitle}>Tutor Profile</Text>
        </View>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>Teacher details unavailable.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const existingReq = requests.find((r) => {
    const tid = typeof r.teacher === 'object' ? r.teacher?.id : r.teacher;
    return tid === teacher.id && (r.status === 'pending' || r.status === 'accepted');
  });
  const isConfirmed = existingReq?.bookingStatus === 'confirmed';
  const addonFee = teacher.saasAddonFee && teacher.saasAddonFee > 0 ? teacher.saasAddonFee : 200;
  const baseFeeValue = isConfirmed && existingReq?.agreedMonthlyFee
    ? existingReq.agreedMonthlyFee
    : teacher.matchedMonthlyFee;
  const feeValue = baseFeeValue && !isConfirmed && trackingMode === 'smart'
    ? baseFeeValue + addonFee
    : baseFeeValue;
  const feeText = feeValue
    ? `₹${feeValue.toLocaleString('en-IN')}/month`
    : (teacher.expectedMonthlyFee || 'Flexible');
  const statusText = reqStatusLabel(existingReq);

  const handleRequestDemo = async () => {
    setBusy(true);
    try {
      const res = await createParentDemoRequest({ teacherId: teacher.id, trackingMode });
      showMessage({ message: res.message, type: 'success' });
      const reqs = await fetchParentDemoRequests().catch(() => [] as DemoRequestItem[]);
      setRequests(reqs);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" backgroundColor="#101D36" />
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <ArrowLeft width={20} height={20} color="#FFFFFF" />
        </Pressable>
        <View style={styles.flexOne}>
          <Text style={styles.headerTitle} numberOfLines={1}>{teacher.name}</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {`${formatDistance(teacher.distanceKm)} away • ${teacher.locality || 'Nearby'}`}
          </Text>
        </View>
      </View>

      <DetailBody teacher={teacher} feeText={feeText} />

      <View style={styles.footerBarWrap}>
        {!statusText
          ? (
              <View style={styles.modeToggleTrack}>
                <Pressable
                  style={[styles.modeToggleBtn, trackingMode === 'smart' && styles.modeToggleBtnSmart]}
                  onPress={() => setTrackingMode('smart')}
                >
                  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={trackingMode === 'smart' ? '#FFFFFF' : '#0D9488'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <Path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
                  </Svg>
                  <Text style={[styles.modeToggleText, styles.modeToggleTextSmartIdle, trackingMode === 'smart' && styles.modeToggleTextActive]}>
                    {`Smart (+₹${addonFee})`}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.modeToggleBtn, trackingMode === 'basic' && styles.modeToggleBtnActive]}
                  onPress={() => setTrackingMode('basic')}
                >
                  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={trackingMode === 'basic' ? '#334155' : '#64748B'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </Svg>
                  <Text style={[styles.modeToggleText, trackingMode === 'basic' && styles.modeToggleTextBasicActive]}>
                    Basic
                  </Text>
                </Pressable>
              </View>
            )
          : null}
        <View style={styles.footerBar}>
          <View style={styles.footerFeeCol}>
            <Text style={styles.footerFeeLbl}>Monthly Fee</Text>
            <Text style={styles.footerFeeVal} numberOfLines={1} adjustsFontSizeToFit>
              {feeText}
            </Text>
          </View>
          {statusText
            ? (
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>{statusText}</Text>
                </View>
              )
            : (
                <Pressable style={[styles.demoBtn, busy && styles.disabled]} disabled={busy} onPress={() => void handleRequestDemo()}>
                  <Text style={styles.demoBtnText}>{busy ? 'Sending...' : 'Request Free Demo'}</Text>
                </Pressable>
              )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#101D36' },
  flexOne: { flex: 1 },
  footerBarWrap: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 8,
  },
  modeToggleTrack: { flexDirection: 'row', backgroundColor: '#F0FDFA', borderRadius: 11, padding: 3, gap: 3, borderWidth: 1, borderColor: '#CCFBF1' },
  modeToggleBtn: { flex: 1, flexDirection: 'row', gap: 5, paddingVertical: 7.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modeToggleBtnActive: { backgroundColor: '#CBD5E1' },
  modeToggleBtnSmart: { backgroundColor: '#0D9488' },
  modeToggleText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  modeToggleTextBasicActive: { color: '#334155' },
  modeToggleTextSmartIdle: { color: '#0F766E' },
  modeToggleTextActive: { color: '#FFFFFF' },
  header: {
    backgroundColor: '#101D36',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  headerSub: { color: '#94A3B8', fontSize: 12, marginTop: 1 },
  scroll: { flex: 1, backgroundColor: '#F8FAFC' },
  body: { padding: 16, gap: 12, paddingBottom: 24 },
  emptyWrap: { flex: 1, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#64748B', fontSize: 14, fontWeight: '600' },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { position: 'relative' },
  avatarTickBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    elevation: 2,
  },
  avatarTickBadgeUnverified: {
    backgroundColor: '#64748B',
    borderColor: '#FFFFFF',
  },
  avatarTickImg: { width: 15, height: 15 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  name: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  meta: { fontSize: 12.5, color: '#64748B', fontWeight: '600', marginTop: 2 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedText: { color: '#0F766E', fontSize: 11, fontWeight: '800' },
  modeBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  modeSaas: { backgroundColor: '#DCFCE7' },
  modeLead: { backgroundColor: '#F1F5F9' },
  modeText: { fontSize: 11, fontWeight: '800' },
  modeTextSaas: { color: '#15803D' },
  modeTextLead: { color: '#475569' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  bioText: {
    fontSize: 13.5,
    lineHeight: 21,
    color: '#334155',
    fontWeight: '400',
    paddingHorizontal: 2,
    marginTop: 2,
    includeFontPadding: true,
    flexShrink: 1,
  },
  metricPill: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  metricVal: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  metricLbl: { fontSize: 10, fontWeight: '600', color: '#64748B', marginTop: 2 },
  uspBox: {
    backgroundColor: '#F0FDFA',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#99F6E4',
    padding: 12,
    gap: 4,
  },
  uspLabel: { fontSize: 11.5, fontWeight: '800', color: '#0F766E' },
  uspText: { fontSize: 13, color: '#134E4A', lineHeight: 19 },
  saasCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  saasHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  saasTitleCol: { flex: 1, gap: 1 },
  saasTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  saasSub: { fontSize: 11.5, color: '#0F766E', fontWeight: '600' },
  saasTag: { backgroundColor: '#DCFCE7', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  saasTagText: { fontSize: 11, fontWeight: '800', color: '#15803D' },
  perksGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  perkTile: {
    width: '48.5%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  perkTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  perkUnlock: { fontSize: 10, fontWeight: '800', color: '#0F766E' },
  perkIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  perkTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  perkSub: { fontSize: 11, color: '#475569', lineHeight: 15 },
  lockedTag: { backgroundColor: '#E2E8F0', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  lockedTagText: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  leadInfoCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  leadInfoTitle: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  leadInfoText: { fontSize: 11.5, color: '#64748B', lineHeight: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tileBox: {
    width: '48.5%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 10,
    gap: 3,
  },
  tileBoxFee: { backgroundColor: '#F0FDFA', borderColor: '#CCFBF1' },
  tileLbl: { fontSize: 10.5, fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.3 },
  tileVal: { fontSize: 13.5, fontWeight: '700', color: '#0F172A', lineHeight: 18 },
  chipTwoCol: { flexDirection: 'row', gap: 10, marginTop: 4 },
  chipColItem: { flex: 1, gap: 6 },
  boardsInlineRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  chipSection: { gap: 6, marginTop: 4 },
  chipSectionLbl: { fontSize: 11, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.3 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  subjectPill: { backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  subjectPillText: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  infoChip: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 10, paddingVertical: 4.5, borderRadius: 999 },
  infoChipText: { fontSize: 12, fontWeight: '700', color: '#0B69A3' },
  boardChip: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 4.5, borderRadius: 999 },
  boardChipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  availStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginTop: 4,
  },
  availDot: { width: 7, height: 7, borderRadius: 4 },
  availText: { fontSize: 12.5, fontWeight: '600', color: '#334155' },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  kvLabel: { fontSize: 12.5, color: '#64748B', fontWeight: '600' },
  kvValue: { flex: 1, textAlign: 'right', fontSize: 12.5, color: '#0F172A', fontWeight: '700' },
  footerBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  footerFeeCol: { flex: 1, minWidth: 0 },
  footerFeeLbl: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  footerFeeVal: { fontSize: 15, color: '#0F172A', fontWeight: '800' },
  demoBtn: {
    flexShrink: 0,
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  disabled: { opacity: 0.6 },
  demoBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  statusPill: {
    flexShrink: 0,
    backgroundColor: '#CCFBF1',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  statusPillText: { color: '#0F766E', fontSize: 12.5, fontWeight: '800' },
});
