import type { TeacherAreaOverview, TeacherOnboardingProfile } from '../onboarding/api';
import { useFocusEffect } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { fetchTeacherAreaOverview, fetchTeacherOnboarding } from '../onboarding/api';
import { useTeacherMe } from '../teaching-api';
import { AreaMapCard } from './area-overview-section';

export function TeacherMapTabScreen() {
  const user = useAuthStore.use.user();
  const me = useTeacherMe();
  const [profile, setProfile] = React.useState<TeacherOnboardingProfile | null>(null);
  const [overview, setOverview] = React.useState<TeacherAreaOverview | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    try {
      const [p, area] = await Promise.all([
        fetchTeacherOnboarding().catch(() => null),
        fetchTeacherAreaOverview().catch(() => null),
      ]);
      setProfile(p);
      setOverview(area);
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

  const isLive = Boolean(profile?.isLiveOnMap);
  const hasUploadedDocs = Boolean(
    (profile?.kyc?.aadhaarStatus === 'uploaded' || profile?.kyc?.aadhaarStatus === 'verified')
    && (profile?.kyc?.qualificationStatus === 'uploaded' || profile?.kyc?.qualificationStatus === 'verified'),
  );
  const isKycVerified = Boolean(profile?.kyc?.status === 'verified' && hasUploadedDocs);
  const name = profile?.name || me.data?.name || user?.name || user?.email?.split('@')[0] || 'Teacher';
  const subtitle = overview?.center?.locality
    ? `${overview.center.locality} (${overview.center.radiusKm} km radius)`
    : 'Your teaching area';

  return (
    <Screen title="Area Map" subtitle={subtitle} scroll={false}>
      {loading && !overview
        ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#0D9488" />
              <Text style={styles.muted}>Loading area map...</Text>
            </View>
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
                onRequestSent={() => void load()}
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
  },
  muted: { color: '#64748B', fontSize: 13, fontWeight: '600' },
});
