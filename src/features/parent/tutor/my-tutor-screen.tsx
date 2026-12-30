import type { DemoRequestItem } from '../map/api';
import { useFocusEffect, useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ChevronRight, Clock, Plus, Users } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { getDefaultTeacherAvatar } from '@/features/teacher/teacher-avatar';
import { fetchParentDemoRequests } from '../map/api';

type TutorTab = 'active' | 'history';

function SparkleIcon({ color = '#0F766E', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
    </Svg>
  );
}

function BookIcon({ color = '#475569', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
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

function fmtShortDate(iso?: string | null) {
  if (!iso)
    return null;
  const d = new Date(iso.includes('T') ? iso : `${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime()))
    return null;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function isSmartTutor(item: DemoRequestItem) {
  return item.trackingMode === 'smart';
}

function TutorsStatsRow({ activeCount, smartCount, baseCount }: { activeCount: number; smartCount: number; baseCount: number }) {
  return (
    <View style={styles.statsRow}>
      <View style={styles.statCard}>
        <View style={styles.statTopRow}>
          <Text style={[styles.statValue, { color: '#0B69A3' }]}>{activeCount}</Text>
          <View style={[styles.statIconBox, { backgroundColor: '#E0F2FE' }]}>
            <Users color="#0B69A3" size={14} />
          </View>
        </View>
        <View style={styles.statLabelRow}>
          <View style={[styles.statDot, { backgroundColor: '#22C55E' }]} />
          <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>Active</Text>
        </View>
      </View>

      <View style={styles.statCard}>
        <View style={styles.statTopRow}>
          <Text style={[styles.statValue, { color: '#0F766E' }]}>{smartCount}</Text>
          <View style={[styles.statIconBox, { backgroundColor: '#CCFBF1' }]}>
            <SparkleIcon color="#0F766E" size={14} />
          </View>
        </View>
        <View style={styles.statLabelRow}>
          <View style={[styles.statDot, { backgroundColor: '#0D9488' }]} />
          <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>Smart Plan</Text>
        </View>
      </View>

      <View style={styles.statCard}>
        <View style={styles.statTopRow}>
          <Text style={[styles.statValue, { color: '#475569' }]}>{baseCount}</Text>
          <View style={[styles.statIconBox, { backgroundColor: '#F1F5F9' }]}>
            <BookIcon color="#475569" size={13} />
          </View>
        </View>
        <View style={styles.statLabelRow}>
          <View style={[styles.statDot, { backgroundColor: '#94A3B8' }]} />
          <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>Base Plan</Text>
        </View>
      </View>
    </View>
  );
}

function TutorsSegmentTabs({
  tab,
  activeCount,
  historyCount,
  onChange,
}: {
  tab: TutorTab;
  activeCount: number;
  historyCount: number;
  onChange: (next: TutorTab) => void;
}) {
  return (
    <View style={styles.segmentTrack}>
      <Pressable
        style={[styles.segmentBtn, tab === 'active' && styles.segmentBtnActive]}
        onPress={() => onChange('active')}
        accessibilityRole="tab"
        accessibilityState={{ selected: tab === 'active' }}
      >
        <Text style={[styles.segmentText, tab === 'active' && styles.segmentTextActive]}>
          {`Active (${activeCount})`}
        </Text>
      </Pressable>
      <Pressable
        style={[styles.segmentBtn, tab === 'history' && styles.segmentBtnActive]}
        onPress={() => onChange('history')}
        accessibilityRole="tab"
        accessibilityState={{ selected: tab === 'history' }}
      >
        <Text style={[styles.segmentText, tab === 'history' && styles.segmentTextActive]}>
          {`Past / History (${historyCount})`}
        </Text>
      </Pressable>
    </View>
  );
}

function TutorListCard({
  item,
  isHistory,
  onPress,
}: {
  item: DemoRequestItem;
  isHistory: boolean;
  onPress: () => void;
}) {
  const t = typeof item.teacher === 'object' && item.teacher ? item.teacher : null;
  const name = t?.name || 'Home Tutor';
  const subject = t?.primarySubject || 'All Subjects';
  const fee = item.agreedMonthlyFee || item.baseMonthlyFee || null;
  const isSmart = isSmartTutor(item);
  const hasIncomingRequest = !isHistory && item.smartTrackingRequestedBy === 'teacher';
  const endedLabel = fmtShortDate(item.confirmedAt || item.createdAt);

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      disabled={isHistory && item.bookingStatus !== 'confirmed'}
    >
      <View style={styles.cardTop}>
        <View style={[styles.avatar, isHistory && styles.avatarMuted]}>
          <Image source={t?.avatar ? { uri: t.avatar } : getDefaultTeacherAvatar(t?.gender)} style={styles.avatarImg} resizeMode="cover" />
        </View>
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {[subject, t?.boards].filter(Boolean).join(' • ') || 'Home Tuition'}
          </Text>
        </View>
        <View style={[styles.statusBadge, isHistory ? styles.statusHistory : styles.statusActive]}>
          <View style={[styles.statusDot, isHistory ? styles.dotHistory : styles.dotActive]} />
          <Text style={[styles.statusText, isHistory ? styles.textHistory : styles.textActive]}>
            {isHistory ? 'PAST' : 'ACTIVE'}
          </Text>
        </View>
      </View>

      <View style={styles.infoGrid}>
        <View style={styles.infoLeft}>
          {t?.locality
            ? (
                <View style={styles.infoItem}>
                  <PinIcon color="#64748B" size={13} />
                  <Text style={styles.infoText} numberOfLines={1}>{t.locality}</Text>
                </View>
              )
            : null}
          {item.preferredSlot
            ? (
                <View style={styles.infoItem}>
                  <Clock color="#64748B" size={13} />
                  <Text style={styles.infoText} numberOfLines={1}>{item.preferredSlot}</Text>
                </View>
              )
            : null}
        </View>
        <View style={styles.feeBox}>
          <Text style={styles.feeLabel}>{isHistory ? 'Ended' : 'Monthly Fee'}</Text>
          <Text style={isHistory ? styles.dateVal : styles.feeVal}>
            {isHistory ? (endedLabel || 'Closed') : (fee ? `₹${fee.toLocaleString('en-IN')}/mo` : '—')}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <View style={[styles.modePill, isSmart ? styles.modeSmart : styles.modeBasic]}>
            <View style={[styles.modeDot, isSmart ? styles.modeDotSmart : styles.modeDotBasic]} />
            <Text style={[styles.modeText, isSmart ? styles.modeTextSmart : styles.modeTextBasic]}>
              {isSmart ? 'Smart Plan' : 'Base Plan'}
            </Text>
          </View>
          {hasIncomingRequest
            ? (
                <View style={styles.reqBadge}>
                  <Text style={styles.reqBadgeText}>Request Pending</Text>
                </View>
              )
            : null}
        </View>
        <View style={styles.footerRight}>
          {!isHistory
            ? (
                <View style={styles.actionWrap}>
                  <Text style={styles.actionText}>{isSmart ? 'Open Tracking' : 'View Details'}</Text>
                  <ChevronRight size={15} color="#0F766E" />
                </View>
              )
            : null}
        </View>
      </View>
    </Pressable>
  );
}

function EmptyState({ tab, onFindTutor }: { tab: TutorTab; onFindTutor: () => void }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>
        {tab === 'active' ? 'No Active Tutors Yet' : 'No Past Tutors Yet'}
      </Text>
      <Text style={styles.emptySub}>
        {tab === 'active'
          ? 'You can study different subjects with different tutors. Find a tutor on Tutor Match to get started.'
          : 'Tutors from completed, declined, or ended tuitions will appear here as your history.'}
      </Text>
      {tab === 'active'
        ? (
            <Pressable style={styles.findBtn} onPress={onFindTutor}>
              <Plus color="#FFFFFF" width={15} height={15} />
              <Text style={styles.findBtnText}>Find Tutors</Text>
            </Pressable>
          )
        : null}
    </View>
  );
}

export function MyTutorScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [tab, setTab] = React.useState<TutorTab>('active');
  const [allRequests, setAllRequests] = React.useState<DemoRequestItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const list = await fetchParentDemoRequests();
      setAllRequests(list ?? []);
    }
    catch {
      setAllRequests([]);
    }
    finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load]),
  );

  const activeTutors = React.useMemo(
    () => allRequests.filter(r => r.bookingStatus === 'confirmed' && r.status !== 'cancelled' && r.status !== 'declined'),
    [allRequests],
  );
  const historyTutors = React.useMemo(
    () => allRequests.filter(r => r.status === 'cancelled' || r.status === 'declined' || r.bookingStatus === 'declined'),
    [allRequests],
  );

  const smartCount = activeTutors.filter(isSmartTutor).length;
  const baseCount = activeTutors.length - smartCount;
  const visible = tab === 'active' ? activeTutors : historyTutors;

  return (
    <Screen
      title="My Tutors"
      subtitle="Active tutors & past history"
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }}
      bottomInset={insets.bottom + 76}
    >
      <TutorsStatsRow activeCount={activeTutors.length} smartCount={smartCount} baseCount={baseCount} />
      <TutorsSegmentTabs tab={tab} activeCount={activeTutors.length} historyCount={historyTutors.length} onChange={setTab} />

      {loading && allRequests.length === 0
        ? <ActivityIndicator size="large" color="#0F766E" style={{ marginTop: 32 }} />
        : visible.length === 0
          ? <EmptyState tab={tab} onFindTutor={() => router.push('/parent' as any)} />
          : (
              <View style={styles.list}>
                {visible.map(item => (
                  <TutorListCard
                    key={item.id}
                    item={item}
                    isHistory={tab === 'history'}
                    onPress={() => router.push(`/parent/tracking/${item.id}` as any)}
                  />
                ))}
                {tab === 'active'
                  ? (
                      <Pressable style={styles.addMoreBtn} onPress={() => router.push('/parent' as any)}>
                        <Plus color="#0F766E" width={15} height={15} />
                        <Text style={styles.addMoreText}>Add Tutor for Another Subject</Text>
                      </Pressable>
                    )
                  : null}
              </View>
            )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 11,
    justifyContent: 'space-between',
    gap: 5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  statTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  statIconBox: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  statValue: { fontSize: 22, fontWeight: '800', lineHeight: 26, flexShrink: 1 },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statDot: { width: 7, height: 7, borderRadius: 4, flexShrink: 0 },
  statLabel: { fontSize: 11.5, fontWeight: '600', color: '#475569', flexShrink: 1 },

  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 3,
    marginBottom: 14,
  },
  segmentBtn: { flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segmentBtnActive: { backgroundColor: '#0F766E' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  segmentTextActive: { color: '#FFFFFF', fontWeight: '700' },

  list: { gap: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 11,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardPressed: { opacity: 0.88, transform: [{ scale: 0.995 }] },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#F1F5F9', overflow: 'hidden', borderWidth: 1, borderColor: '#E2E8F0' },
  avatarMuted: { opacity: 0.7 },
  avatarImg: { width: '100%', height: '100%' },
  identity: { flex: 1, gap: 2 },
  name: { fontSize: 15.5, fontWeight: '700', color: '#0F172A' },
  meta: { fontSize: 12.5, fontWeight: '500', color: '#64748B' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  statusActive: { backgroundColor: '#DCFCE7' },
  statusHistory: { backgroundColor: '#F1F5F9' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { backgroundColor: '#16A34A' },
  dotHistory: { backgroundColor: '#94A3B8' },
  statusText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  textActive: { color: '#15803D' },
  textHistory: { color: '#475569' },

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
  feeBox: { alignItems: 'flex-end', paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: '#E2E8F0' },
  feeLabel: { fontSize: 10, fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.3 },
  feeVal: { fontSize: 14, fontWeight: '800', color: '#0F766E', marginTop: 1 },
  dateVal: { fontSize: 12.5, fontWeight: '700', color: '#475569', marginTop: 1 },

  footer: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3.5, borderRadius: 999 },
  modeSmart: { backgroundColor: '#CCFBF1' },
  modeBasic: { backgroundColor: '#F1F5F9' },
  modeDot: { width: 5, height: 5, borderRadius: 2.5 },
  modeDotSmart: { backgroundColor: '#0F766E' },
  modeDotBasic: { backgroundColor: '#64748B' },
  modeText: { fontSize: 10.5, fontWeight: '700' },
  modeTextSmart: { color: '#0F766E' },
  modeTextBasic: { color: '#475569' },
  reqBadge: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 999 },
  reqBadgeText: { fontSize: 10, fontWeight: '700', color: '#1D4ED8' },
  actionWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionText: { fontSize: 12.5, fontWeight: '700', color: '#0F766E' },

  addMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderStyle: 'dashed',
    backgroundColor: '#F0FDFA',
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 2,
  },
  addMoreText: { fontSize: 12.5, fontWeight: '700', color: '#0F766E' },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', lineHeight: 18 },
  findBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, backgroundColor: '#0F766E', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  findBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
