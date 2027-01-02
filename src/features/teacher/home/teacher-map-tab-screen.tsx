import type { ParentPopulationPin, TeacherAreaOverview, TeacherOnboardingProfile } from '../onboarding/api';
import type { DiscoveryMode } from '@/components/wf/online-radar-view';
import { useFocusEffect } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/wf';
import { DiscoveryModeToggle, OnlineRadarView } from '@/components/wf/online-radar-view';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { fetchTeacherAreaOverview, fetchTeacherOnboarding } from '../onboarding/api';
import { useTeacherMe } from '../teaching-api';
import { AreaMapCard } from './area-overview-section';
import { ParentDotDetailModal } from './parent-dot-detail-modal';

export function TeacherMapTabScreen() {
  const user = useAuthStore.use.user();
  const me = useTeacherMe();
  const [profile, setProfile] = React.useState<TeacherOnboardingProfile | null>(null);
  const [overview, setOverview] = React.useState<TeacherAreaOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [discoveryMode, setDiscoveryMode] = React.useState<DiscoveryMode>('offline');
  const [modeInitialized, setModeInitialized] = React.useState(false);
  const [radarSelectedPin, setRadarSelectedPin] = React.useState<ParentPopulationPin | null>(null);

  const load = React.useCallback(async (modeOverride?: DiscoveryMode) => {
    try {
      const targetMode = modeOverride ?? discoveryMode;
      const [p, area] = await Promise.all([
        fetchTeacherOnboarding().catch(() => null),
        fetchTeacherAreaOverview(targetMode).catch(() => null),
      ]);
      setProfile(p);

      if (!modeInitialized && p?.teachingMode === 'online' && !modeOverride) {
        setModeInitialized(true);
        setDiscoveryMode('online');
        const onlineArea = await fetchTeacherAreaOverview('online').catch(() => area);
        setOverview(onlineArea);
        return;
      }
      if (!modeInitialized)
        setModeInitialized(true);
      setOverview(area);
    }
    finally {
      setLoading(false);
    }
  }, [discoveryMode, modeInitialized]);

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load]),
  );

  const handleRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await load(discoveryMode);
    }
    finally {
      setRefreshing(false);
    }
  }, [load, discoveryMode]);

  const handleModeChange = (next: DiscoveryMode) => {
    setModeInitialized(true);
    setDiscoveryMode(next);
    setLoading(true);
    void load(next);
  };

  const isLive = Boolean(profile?.isLiveOnMap);
  const hasUploadedDocs = Boolean(
    (profile?.kyc?.aadhaarStatus === 'uploaded' || profile?.kyc?.aadhaarStatus === 'verified')
    && (profile?.kyc?.qualificationStatus === 'uploaded' || profile?.kyc?.qualificationStatus === 'verified'),
  );
  const isKycVerified = Boolean(profile?.kyc?.status === 'verified' && hasUploadedDocs);
  const name = profile?.name || me.data?.name || user?.name || user?.email?.split('@')[0] || 'Teacher';
  const supportsOnline = profile?.teachingMode === 'online' || profile?.teachingMode === 'both';
  const effectiveMode: DiscoveryMode = supportsOnline ? discoveryMode : 'offline';
  const subtitle = effectiveMode === 'online'
    ? 'Online Radar • Privacy-safe student matches'
    : overview?.center?.locality
      ? `${overview.center.locality} (${overview.center.radiusKm} km radius)`
      : 'Your teaching area';

  const onlinePins = React.useMemo(
    () => (overview?.parentPins ?? []).filter(p => p.dotColor !== 'red'),
    [overview?.parentPins],
  );

  return (
    <Screen title={effectiveMode === 'online' ? 'Online Radar' : 'Area Map'} subtitle={subtitle} scroll={false}>
      {supportsOnline
        ? (
            <View style={styles.toggleBar}>
              <DiscoveryModeToggle mode={effectiveMode} onChange={handleModeChange} />
            </View>
          )
        : null}

      {loading && !overview
        ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#0D9488" />
              <Text style={styles.muted}>
                {effectiveMode === 'online' ? 'Scanning online students...' : 'Loading area map...'}
              </Text>
            </View>
          )
        : effectiveMode === 'online'
          ? (
              <>
                <OnlineRadarView
                  items={onlinePins.map(p => ({
                    id: p.id,
                    label: `${p.studentClass || 'Student'} · ${p.board || ''}`.trim(),
                    sublabel: p.subjects || undefined,
                    matchPercent: p.matchPercent ?? 70,
                    color: (p.matchPercent ?? 0) >= 90 ? '#0F766E' : (p.matchPercent ?? 0) >= 70 ? '#0284C7' : '#64748B',
                  }))}
                  centerName={name}
                  centerAvatarUri={user?.avatar}
                  selectedId={radarSelectedPin?.id ?? null}
                  emptyTitle="No Online Student Leads"
                  emptySubtitle="Switch to Nearby Map or check back soon as online learners post requirements."
                  onSelect={(id) => {
                    const hit = onlinePins.find(p => p.id === id) ?? null;
                    setRadarSelectedPin(hit);
                  }}
                />
                <ParentDotDetailModal
                  pin={radarSelectedPin}
                  onClose={() => setRadarSelectedPin(null)}
                  onRequestSent={() => void load('online')}
                />
              </>
            )
          : overview
            ? (
                <AreaMapCard
                  overview={overview}
                  teacherName={name}
                  teacherGender={profile?.gender}
                  teacherClasses={profile?.classLevels}
                  teacherSubjects={profile?.primarySubject}
                  avatarUrl={user?.avatar}
                  isKycVerified={isKycVerified}
                  unverifiedBanner={!isLive}
                  fullScreenMap
                  refreshing={refreshing}
                  onRefresh={() => void handleRefresh()}
                  onRequestSent={() => void load('offline')}
                />
              )
            : (
                <View style={styles.center}>
                  <Text style={styles.muted}>Unable to load area map right now.</Text>
                </View>
              )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggleBar: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
  },
  muted: { color: '#64748B', fontSize: 13, fontWeight: '600' },
});
