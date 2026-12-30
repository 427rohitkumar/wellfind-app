import type { TeacherAreaOverview, TeacherOnboardingProfile } from '../onboarding/api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRight } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { client } from '@/lib/api/client';
import { fetchTeacherAreaOverview, fetchTeacherOnboarding } from '../onboarding/api';
import { useTeacherMe } from '../teaching-api';
import { AreaOverviewSection } from './area-overview-section';
import { GoLivePlanCard, LiveVisibilityCard } from './go-live-plan-card';

type MiniDemoRequest = {
  id: number;
  initiatedBy?: 'parent' | 'teacher';
  status: string;
  bookingStatus?: string;
  agreedMonthlyFee?: number | null;
  parentFeeConfirmed?: boolean;
};

function NextActionStrip({
  pendingIncoming,
  awaitingFeeConfirm,
  vacantNearby,
  onOpenRequests,
  onOpenMap,
}: {
  pendingIncoming: number;
  awaitingFeeConfirm: number;
  vacantNearby: number;
  onOpenRequests: () => void;
  onOpenMap: () => void;
}) {
  let label = '';
  let sub = '';
  let cta = '';
  let onPress = onOpenMap;

  if (pendingIncoming > 0) {
    label = `${pendingIncoming} new request${pendingIncoming > 1 ? 's' : ''} waiting`;
    sub = 'Reply quickly to unlock direct calls & win demos';
    cta = 'View';
    onPress = onOpenRequests;
  }
  else if (awaitingFeeConfirm > 0) {
    label = `${awaitingFeeConfirm} fee confirmation${awaitingFeeConfirm > 1 ? 's' : ''} pending`;
    sub = 'Confirmed tuition waiting for final fee sign-off';
    cta = 'Open';
    onPress = onOpenRequests;
  }
  else if (vacantNearby > 0) {
    label = `${vacantNearby} vacant student${vacantNearby > 1 ? 's' : ''} nearby`;
    sub = 'Tap map pins to send a teaching request directly';
    cta = 'Explore';
    onPress = onOpenMap;
  }
  else {
    return null;
  }

  return (
    <Pressable style={styles.nextActionCard} onPress={onPress}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.nextActionLabel}>{`NEXT ACTION • ${label.toUpperCase()}`}</Text>
        <Text style={styles.nextActionSub}>{sub}</Text>
      </View>
      <View style={styles.nextActionPill}>
        <Text style={styles.nextActionCta}>{cta}</Text>
        <ChevronRight size={13} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}

function GrowthInsightsCard({
  overview,
  isLive,
  saasOptIn,
  onOpenProfile,
}: {
  overview: TeacherAreaOverview | null;
  isLive: boolean;
  saasOptIn: boolean;
  onOpenProfile: () => void;
}) {
  return (
    <View style={styles.growthWrap}>
      <View style={styles.growthCard}>
        <Text style={styles.growthTitle}>
          {saasOptIn ? 'Smart Tracking Active ✓' : 'Boost Earnings with Smart Tracking'}
        </Text>
        <Text style={styles.growthText}>
          {saasOptIn
            ? 'You earn +₹200/mo extra per student with live attendance, tests & progress reports that build parent trust.'
            : isLive
              ? 'Enable Smart Tracking (+₹200/mo extra earning & higher parent trust) to stand out on the map.'
              : 'Complete verification above so nearby parents can discover your profile and send demo requests.'}
        </Text>
        {isLive && !saasOptIn
          ? (
              <Pressable style={styles.saasCtaBtn} onPress={onOpenProfile}>
                <Text style={styles.saasCtaText}>Enable Smart Tracking (+₹200/mo)</Text>
              </Pressable>
            )
          : null}
        {overview
          ? (
              <View style={styles.growthTipBox}>
                <Text style={styles.growthTipTitle}>
                  {`Demand in ${overview.center.locality}: ${overview.demandLevel}`}
                </Text>
                <Text style={styles.growthTipSub}>
                  {`${overview.activeParentsCount} active students and ${overview.nearbyTeachersCount} teachers within ${overview.center.radiusKm} km.`}
                </Text>
              </View>
            )
          : null}
      </View>
    </View>
  );
}

export function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore.use.user();
  const me = useTeacherMe();
  const [profile, setProfile] = React.useState<TeacherOnboardingProfile | null>(null);
  const [overview, setOverview] = React.useState<TeacherAreaOverview | null>(null);
  const [demoReqs, setDemoReqs] = React.useState<MiniDemoRequest[]>([]);
  const [refreshing, setRefreshing] = React.useState(false);

  const loadDashboard = React.useCallback(async () => {
    const [p, area, reqs] = await Promise.all([
      fetchTeacherOnboarding().catch(() => null),
      fetchTeacherAreaOverview().catch(() => null),
      client.get<{ requests: MiniDemoRequest[] }>('/api/teachers/me/demo-requests').then(r => r.data.requests ?? []).catch(() => [] as MiniDemoRequest[]),
    ]);
    setProfile(p);
    setOverview(area);
    setDemoReqs(reqs);
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const isLive = Boolean(profile?.isLiveOnMap);
  const name = profile?.name || me.data?.name || user?.name || user?.email?.split('@')[0] || 'Teacher';
  const pendingIncoming = demoReqs.filter(r => r.status === 'pending' && r.initiatedBy !== 'teacher').length;
  const awaitingFeeConfirm = demoReqs.filter(r => r.bookingStatus === 'confirmed' && Boolean(r.agreedMonthlyFee) && !r.parentFeeConfirmed).length;
  const vacantNearby = (overview?.parentPins ?? []).filter(pin => pin.dotColor !== 'red').length;

  return (
    <Screen
      title={`Hello, ${name}`}
      subtitle="Teacher Portal"
      titleStyle={styles.headerTitle}
      subtitleStyle={styles.headerSubtitle}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void Promise.all([me.refetch(), loadDashboard()]).finally(() => setRefreshing(false));
      }}
      bottomInset={insets.bottom + 70}
    >
      {!isLive
        ? (
            <GoLivePlanCard
              locality={profile?.locality}
              name={name}
              gender={profile?.gender}
              phone={profile?.mobile}
              email={profile?.email}
              latitude={profile?.latitude}
              longitude={profile?.longitude}
              radiusKm={profile?.serviceRadiusKm}
              kyc={profile?.kyc}
              onActivated={() => void loadDashboard()}
            />
          )
        : (
            <LiveVisibilityCard
              locality={profile?.locality}
              name={name}
              gender={profile?.gender}
              latitude={profile?.latitude}
              longitude={profile?.longitude}
              radiusKm={profile?.serviceRadiusKm}
              planType={profile?.planType}
              kyc={profile?.kyc}
              parentPins={overview?.parentPins}
              onUploaded={() => void loadDashboard()}
            />
          )}
      {overview ? <AreaOverviewSection overview={overview} /> : null}
      {isLive
        ? (
            <NextActionStrip
              pendingIncoming={pendingIncoming}
              awaitingFeeConfirm={awaitingFeeConfirm}
              vacantNearby={vacantNearby}
              onOpenRequests={() => router.push('/(app)/requests' as any)}
              onOpenMap={() => router.push('/(app)/map' as any)}
            />
          )
        : null}
      <GrowthInsightsCard
        overview={overview}
        isLive={isLive}
        saasOptIn={Boolean(profile?.saasOptIn)}
        onOpenProfile={() => router.push('/(app)/profile' as any)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '500',
    fontFamily: 'Inter',
  },
  subTabTrack: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabBtnActive: {
    backgroundColor: '#059669',
  },
  subTabText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  subTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  growthWrap: { gap: 12 },
  growthCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  growthTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  growthText: { fontSize: 12.5, color: '#64748B', lineHeight: 18 },
  growthTipBox: {
    backgroundColor: '#F0FDFA',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    gap: 3,
    marginTop: 2,
  },
  growthTipTitle: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  growthTipSub: { fontSize: 11.5, color: '#334155' },
  nextActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#101D36',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  nextActionLabel: { fontSize: 11, fontWeight: '900', color: '#35D0BA', letterSpacing: 0.4 },
  nextActionSub: { fontSize: 12, color: '#E2E8F0', fontWeight: '500' },
  nextActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#0D9488',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  nextActionCta: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  saasCtaBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    marginTop: 2,
  },
  saasCtaText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
});
