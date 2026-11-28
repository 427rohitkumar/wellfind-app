import { Redirect, Tabs } from 'expo-router';
import * as React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ClipboardList,
  Clock,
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

/** Teacher portal: Dashboard, Application Status, My Students, Allocation History, Fees & History, and a "⋯" menu. */
export default function TabLayout() {
  const status = useAuth.use.status();
  const user = useAuth.use.user();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 28 : 10);
  const [menuOpen, setMenuOpen] = React.useState(false);

  const me = useTeacherMe();
  const app = useMyApplication();
  const isApproved
    = me.data?.approvalStatus === 'approved'
      || me.data?.status === 'approved'
      || app.data?.approved === true
      || app.data?.status === 'approved';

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
          name="students"
          options={{
            title: 'Students',
            tabBarIcon: ({ color }) => <Users color={color} size={22} />,
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: 'History',
            tabBarIcon: ({ color }) => <Clock color={color} size={22} />,
          }}
        />
        <Tabs.Screen
          name="fees"
          options={{
            title: 'Fees',
            tabBarIcon: ({ color }) => <Wallet color={color} size={22} />,
            href: isApproved ? undefined : null,
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: 'More',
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
          }}
        />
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
