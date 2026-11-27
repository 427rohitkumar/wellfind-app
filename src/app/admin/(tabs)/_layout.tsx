import { Tabs } from 'expo-router';
import * as React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { Award, ClipboardList, Dots, House, Users } from '@/components/ui/icons';
import { AdminMoreSheet } from '@/features/admin/admin-menu';
import { usePermissions } from '@/lib/hooks/use-permissions';

const ACTIVE = '#0D9488';
const INACTIVE = '#64748B';

export default function AdminTabs() {
  const { can } = usePermissions();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const show = {
    inquiries: can('student_inquiries') || can('teacher_inquiries'),
    students: can('students'),
    teachers: can('teachers'),
  };
  const hide = (visible: boolean) => (visible ? {} : { href: null as null });

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: ACTIVE,
          tabBarInactiveTintColor: INACTIVE,
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.tabBarLabel,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Dashboard', tabBarIcon: ({ color }) => <House color={color} size={22} /> }} />
        <Tabs.Screen name="enquiries" options={{ title: 'Enquiries', ...hide(show.inquiries), tabBarIcon: ({ color }) => <ClipboardList color={color} size={22} /> }} />
        <Tabs.Screen name="teachers" options={{ title: 'Teachers', ...hide(show.teachers), tabBarIcon: ({ color }) => <Award color={color} size={22} /> }} />
        <Tabs.Screen name="students" options={{ title: 'Students', ...hide(show.students), tabBarIcon: ({ color }) => <Users color={color} size={22} /> }} />
        {/* Tests live in the More menu; the route stays registered so /admin/tests still opens with the tab bar. */}
        <Tabs.Screen name="tests" options={{ title: 'Tests', href: null }} />
        <Tabs.Screen
          name="more"
          options={{
            title: 'More',
            tabBarIcon: ({ color }) => <Dots color={color} size={22} />,
            tabBarButton: () => (
              <Pressable accessibilityRole="button" accessibilityLabel="More menu" onPress={() => setMenuOpen(true)} style={styles.moreBtn}>
                <Dots color={menuOpen ? ACTIVE : INACTIVE} size={24} />
                <Text style={[styles.tabBarLabel, { color: menuOpen ? ACTIVE : INACTIVE }]}>More</Text>
              </Pressable>
            ),
          }}
        />
      </Tabs>
      <AdminMoreSheet visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    height: Platform.OS === 'ios' ? 88 : 66,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 28 : 10,
  },
  tabBarLabel: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600' },
  moreBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
