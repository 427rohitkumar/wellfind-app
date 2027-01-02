import { Redirect, Tabs, usePathname, useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, AppState, BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Award, ClipboardList, House, UserRound } from '@/components/ui/icons';
import { getUserAppRoles, setActiveAppMode } from '@/features/auth/active-app-mode';
import { QuickJoinLearnerScreen } from '@/features/auth/components/quick-join-learner-screen';
import { useAuthStore as useAuth } from '@/features/auth/use-auth-store';
import { useRequestBadgeStore } from '@/features/notifications/request-badge-store';
import { fetchParentDemoRequests } from '@/features/parent/map/api';
import { fetchParentRequirement } from '@/features/parent/onboarding/api';
import { ParentOnboardingScreen } from '@/features/parent/onboarding/parent-onboarding-screen';

function useIncomingRequestsCount(enabled: boolean) {
  const incomingCount = useRequestBadgeStore(s => s.parentBadgeCount);
  const sync = useRequestBadgeStore(s => s.syncParentRequests);
  const load = React.useCallback(async () => {
    try {
      const list = await fetchParentDemoRequests();
      sync(list ?? []);
    }
    catch {
      // keep last known badge
    }
  }, [sync]);
  React.useEffect(() => {
    if (!enabled)
      return undefined;
    void load();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active')
        void load();
    }, 45_000);
    return () => clearInterval(timer);
  }, [enabled, load]);
  return incomingCount;
}

function ParentAuthenticatedShell() {
  const router = useRouter();
  const user = useAuth.use.user();
  const isDualRole = getUserAppRoles(user).includes('teacher');
  const pathname = usePathname();
  const isTrackingRoute = pathname?.startsWith('/parent/tracking');
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 28 : 10);
  const [checking, setChecking] = React.useState(true);
  const [isOnboarded, setIsOnboarded] = React.useState(false);
  const incomingCount = useIncomingRequestsCount(isOnboarded);

  const checkOnboarding = React.useCallback(async () => {
    setChecking(true);
    try {
      const req = await fetchParentRequirement();
      const complete = Boolean(
        req?.studentClass
        && req?.locality
        && typeof req?.latitude === 'number'
        && typeof req?.longitude === 'number',
      );
      setIsOnboarded(complete);
    }
    catch {
      setIsOnboarded(false);
    }
    finally {
      setChecking(false);
    }
  }, []);

  const returnToTeacherMode = React.useCallback(() => {
    setActiveAppMode('teacher');
    router.replace('/');
  }, [router]);

  React.useEffect(() => {
    if (checking || isOnboarded || !isDualRole)
      return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      returnToTeacherMode();
      return true;
    });
    return () => sub.remove();
  }, [checking, isOnboarded, isDualRole, returnToTeacherMode]);

  React.useEffect(() => {
    void checkOnboarding();
  }, [checkOnboarding, user?.id]);

  if (checking) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#35D0BA" />
      </View>
    );
  }

  if (!isOnboarded) {
    if (isDualRole) {
      return (
        <QuickJoinLearnerScreen
          onComplete={() => setIsOnboarded(true)}
          onBack={returnToTeacherMode}
        />
      );
    }
    return <ParentOnboardingScreen onComplete={() => setIsOnboarded(true)} />;
  }

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0D9488',
        tabBarInactiveTintColor: '#64748B',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: { height: 56 + bottomInset, paddingBottom: bottomInset },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tutor Match',
          tabBarIcon: ({ color }) => <House color={color} size={21} />,
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: 'Requests',
          tabBarBadge: incomingCount > 0 ? incomingCount : undefined,
          tabBarBadgeStyle: { backgroundColor: '#DC2626', color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
          tabBarIcon: ({ color }) => <ClipboardList color={color} size={21} />,
        }}
      />
      <Tabs.Screen
        name="tutor"
        options={{
          title: 'My Tutor',
          tabBarLabel: ({ focused, color }) => (
            <Text style={{ fontSize: 11, fontWeight: '600', color: (focused || isTrackingRoute) ? '#0D9488' : color }}>
              My Tutor
            </Text>
          ),
          tabBarIcon: ({ focused, color }) => (
            <Award color={(focused || isTrackingRoute) ? '#0D9488' : color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <UserRound color={color} size={21} />,
        }}
      />
      <Tabs.Screen
        name="requirement"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="tracking/[demoRequestId]"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="tracking/syllabus/[demoRequestId]"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="tracking/tests/[demoRequestId]"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="tracking/report/[demoRequestId]"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="study-mode"
        options={{
          href: null,
          tabBarStyle: { display: 'none' },
        }}
      />
    </Tabs>
  );
}

export default function ParentLayout() {
  const status = useAuth.use.status();
  const user = useAuth.use.user();

  if (status === 'signOut')
    return <Redirect href="/login" />;
  const appRoles = getUserAppRoles(user);
  if (appRoles.length === 0)
    return <Redirect href="/login" />;
  if (!appRoles.includes('student'))
    return <Redirect href="/" />;

  return <ParentAuthenticatedShell />;
}

const styles = StyleSheet.create({
  loader: { flex: 1, backgroundColor: '#101D36', alignItems: 'center', justifyContent: 'center' },
});
