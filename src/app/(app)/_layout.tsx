import { Redirect, Tabs } from 'expo-router';
import * as React from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Award,
  ClipboardList,
  Dots,
  House,
  Users,
  Wallet,
} from '@/components/ui/icons';
import { useAuthStore as useAuth } from '@/features/auth/use-auth-store';
import { TeacherMoreSheet } from '@/features/teacher/teacher-menu';
import { useMyApplication, useTeacherMe } from '@/features/teacher/teaching-api';
import { isAdminRole } from '@/lib/auth/utils';

const ACTIVE = '#0D9488';
const INACTIVE = '#64748B';

/** Poll application approval status every 5s (and on app foreground) until approved. */
function useTeacherApprovalSync(enabled: boolean, refetchAll: () => void) {
  React.useEffect(() => {
    if (!enabled)
      return undefined;
    const timer = setInterval(refetchAll, 5000);
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active')
        refetchAll();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled, refetchAll]);
}

/**
 * Teacher portal tabs:
 * - Pending approval: only Dashboard + Application Status.
 * - Approved: Dashboard, Requirements, My Students, Fees & History, and "More" (Application Status, Entry Tests, Allocation History, Payment Details, Profile).
 */
export default function TabLayout() {
  const status = useAuth.use.status();
  const user = useAuth.use.user();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 28 : 10);
  const [menuOpen, setMenuOpen] = React.useState(false);

  const me = useTeacherMe();
  const app = useMyApplication();
  const isApproved = me.data?.approvalStatus === 'approved' || me.data?.status === 'approved' || app.data?.approved === true || app.data?.status === 'approved';

  const refetchAll = React.useCallback(() => {
    void app.refetch();
    void me.refetch();
  }, [app, me]);

  useTeacherApprovalSync(!isApproved && status === 'signIn' && !isAdminRole(user?.role), refetchAll);

  if (status === 'signOut') {
    return <Redirect href="/login" />;
  }
  if (isAdminRole(user?.role)) {
    return <Redirect href="/admin" />;
  }

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: ACTIVE,
          tabBarInactiveTintColor: INACTIVE,
          tabBarStyle: [styles.tabBar, { height: 56 + bottomInset, paddingBottom: bottomInset }],
          tabBarLabelStyle: styles.tabBarLabel,
          tabBarItemStyle: styles.tabBarItem,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Dashboard',
            tabBarIcon: ({ color }) => <House color={color} size={22} />,
          }}
        />
        <Tabs.Screen
          name="application"
          options={{
            title: 'Application',
            tabBarIcon: ({ color }) => <ClipboardList color={color} size={22} />,
            href: isApproved ? null : undefined,
          }}
        />
        <Tabs.Screen
          name="requirements"
          options={{
            title: 'Requirements',
            tabBarIcon: ({ color }) => <Award color={color} size={22} />,
            href: isApproved ? undefined : null,
          }}
        />
        <Tabs.Screen
          name="students"
          options={{
            title: 'My Students',
            tabBarIcon: ({ color }) => <Users color={color} size={22} />,
            href: isApproved ? undefined : null,
          }}
        />
        <Tabs.Screen
          name="fees"
          options={{
            title: 'Fees & History',
            tabBarIcon: ({ color }) => <Wallet color={color} size={22} />,
            href: isApproved ? undefined : null,
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: 'More',
            ...(isApproved
              ? {
                  tabBarButton: () => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="More menu"
                      onPress={() => setMenuOpen(true)}
                      style={styles.moreBtn}
                    >
                      <Dots color={menuOpen ? ACTIVE : INACTIVE} size={24} />
                      <Text style={[styles.tabBarLabel, { color: menuOpen ? ACTIVE : INACTIVE }]}>
                        More
                      </Text>
                    </Pressable>
                  ),
                }
              : { href: null }),
          }}
        />
        <Tabs.Screen name="history" options={{ href: null }} />
        <Tabs.Screen name="profile" options={{ href: null }} />
        <Tabs.Screen name="payment-details" options={{ href: null }} />
        <Tabs.Screen name="payouts" options={{ href: null }} />
      </Tabs>
      <TeacherMoreSheet visible={menuOpen} onClose={() => setMenuOpen(false)} isApproved={isApproved} />
    </>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    paddingTop: 8,
    elevation: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  tabBarLabel: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600', marginTop: 2 },
  tabBarItem: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  moreBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
