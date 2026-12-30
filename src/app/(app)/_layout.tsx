import { Redirect, Tabs, usePathname } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, Animated, AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  Award,
  Dots,
  House,
  Users,
} from '@/components/ui/icons';
import { getActiveAppMode, getUserAppRoles } from '@/features/auth/active-app-mode';
import { useAuthStore as useAuth } from '@/features/auth/use-auth-store';
import { useRequestBadgeStore } from '@/features/notifications/request-badge-store';
import { fetchTeacherOnboarding } from '@/features/teacher/onboarding/api';
import { TeacherOnboardingScreen } from '@/features/teacher/onboarding/teacher-onboarding-screen';
import { TeacherMoreSheet } from '@/features/teacher/teacher-menu';
import { client } from '@/lib/api/client';

function MapPinTabIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21s-6-5.7-6-10.5a6 6 0 1112 0C18 15.3 12 21 12 21z"
        stroke={color}
        strokeWidth={2}
      />
      <Circle cx={12} cy={10.5} r={2} fill={color} />
    </Svg>
  );
}

const ACTIVE = '#0D9488';
const INACTIVE = '#64748B';

export default function TabLayout() {
  const status = useAuth.use.status();
  const user = useAuth.use.user();

  if (status === 'signOut')
    return <Redirect href="/login" />;
  const appRoles = getUserAppRoles(user);
  if (appRoles.length === 0)
    return <Redirect href="/login" />;
  if (!appRoles.includes('teacher'))
    return <Redirect href="/parent" />;
  if (getActiveAppMode() === 'student' && appRoles.includes('student'))
    return <Redirect href="/parent" />;

  return <TeacherTabs />;
}

function AnimatedTabIcon({ focused, children }: { focused: boolean; children: React.ReactNode }) {
  const scale = React.useRef(new Animated.Value(focused ? 1.06 : 1)).current;
  React.useEffect(() => {
    Animated.spring(scale, {
      toValue: focused ? 1.06 : 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [focused, scale]);

  return (
    <Animated.View style={[styles.iconPill, focused && styles.iconPillActive, { transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}

function MoreTabButton({ menuOpen, onPress }: { menuOpen: boolean; onPress: () => void }) {
  const color = menuOpen ? ACTIVE : INACTIVE;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="More menu"
      onPress={onPress}
      style={styles.tabBarItem}
    >
      <AnimatedTabIcon focused={menuOpen}>
        <Dots color={color} size={18} />
      </AnimatedTabIcon>
      <Text style={[styles.tabBarLabel, { color, fontWeight: menuOpen ? '700' : '600' }]}>More</Text>
    </Pressable>
  );
}

function useTeacherUnseenRequestsCount(enabled: boolean) {
  const count = useRequestBadgeStore(s => s.teacherBadgeCount);
  const sync = useRequestBadgeStore(s => s.syncTeacherRequests);

  const load = React.useCallback(async () => {
    try {
      const { data } = await client.get<{ requests: any[] }>('/api/teachers/me/demo-requests');
      sync(data.requests ?? []);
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

  return count;
}

function TeacherTabs() {
  const user = useAuth.use.user();
  const pathname = usePathname();
  const isInStudentsFlow = pathname.includes('/tracking/');
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 28 : 10);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [checking, setChecking] = React.useState(true);
  const [isOnboarded, setIsOnboarded] = React.useState(false);
  const requestBadgeCount = useTeacherUnseenRequestsCount(isOnboarded);

  const checkOnboarding = React.useCallback(async () => {
    setChecking(true);
    try {
      const profile = await fetchTeacherOnboarding();
      if (profile?.gender && user && (user as { gender?: string | null }).gender !== profile.gender) {
        useAuth.setState({ user: { ...user, gender: profile.gender } as typeof user });
      }
      const complete = Boolean(
        profile?.qualification
        && profile?.primarySubject
        && profile?.classLevels
        && profile?.locality
        && typeof profile?.latitude === 'number'
        && typeof profile?.longitude === 'number',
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
    return <TeacherOnboardingScreen onComplete={() => setIsOnboarded(true)} />;
  }

  return (
    <>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: ACTIVE,
          tabBarInactiveTintColor: INACTIVE,
          tabBarStyle: [styles.tabBar, { height: 58 + bottomInset, paddingBottom: bottomInset }],
          tabBarLabelStyle: styles.tabBarLabel,
          tabBarItemStyle: styles.tabBarItem,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Home', tabBarIcon: ({ color, focused }) => <AnimatedTabIcon focused={focused}><House color={color} size={18} /></AnimatedTabIcon> }}
        />
        <Tabs.Screen
          name="requests"
          options={{
            title: 'Requests',
            tabBarBadge: requestBadgeCount > 0 ? (requestBadgeCount > 99 ? '99+' : requestBadgeCount) : undefined,
            tabBarBadgeStyle: { backgroundColor: '#DC2626', color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
            tabBarIcon: ({ color, focused }) => <AnimatedTabIcon focused={focused}><Award color={color} size={18} /></AnimatedTabIcon>,
          }}
        />
        <Tabs.Screen
          name="map"
          options={{ title: 'Map', tabBarIcon: ({ color, focused }) => <AnimatedTabIcon focused={focused}><MapPinTabIcon color={color} size={18} /></AnimatedTabIcon> }}
        />
        <Tabs.Screen
          name="students"
          options={{
            title: 'Students',
            tabBarIcon: ({ color, focused }) => {
              const active = focused || isInStudentsFlow;
              return (
                <AnimatedTabIcon focused={active}>
                  <Users color={active ? ACTIVE : color} size={18} />
                </AnimatedTabIcon>
              );
            },
            tabBarLabel: ({ color, focused }) => {
              const active = focused || isInStudentsFlow;
              return (
                <Text style={[styles.tabBarLabel, { color: active ? ACTIVE : color, fontWeight: active ? '700' : '600' }]}>
                  Students
                </Text>
              );
            },
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: 'More',
            tabBarButton: () => <MoreTabButton menuOpen={menuOpen} onPress={() => setMenuOpen(true)} />,
          }}
        />
        <Tabs.Screen name="application" options={{ href: null }} />
        <Tabs.Screen name="requirements" options={{ href: null }} />
        <Tabs.Screen name="fees" options={{ href: null }} />
        <Tabs.Screen name="history" options={{ href: null }} />
        <Tabs.Screen name="profile" options={{ href: null }} />
        <Tabs.Screen name="payment-details" options={{ href: null }} />
        <Tabs.Screen name="payouts" options={{ href: null }} />
        <Tabs.Screen name="tracking/[demoRequestId]" options={{ href: null }} />
        <Tabs.Screen name="tracking/syllabus/[demoRequestId]" options={{ href: null }} />
        <Tabs.Screen name="tracking/tests/[demoRequestId]" options={{ href: null }} />
        <Tabs.Screen name="tracking/report/[demoRequestId]" options={{ href: null }} />
      </Tabs>
      <TeacherMoreSheet visible={menuOpen} onClose={() => setMenuOpen(false)} isApproved />
    </>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    paddingTop: 6,
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  tabBarLabel: { fontFamily: 'Inter', fontSize: 9.5, fontWeight: '600', marginTop: 2, lineHeight: 12 },
  tabBarItem: { flex: 1, minHeight: 46, paddingTop: 2, paddingBottom: 2, alignItems: 'center', justifyContent: 'center' },
  iconPill: {
    width: 40,
    height: 26,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: '#CCFBF1',
  },
});
