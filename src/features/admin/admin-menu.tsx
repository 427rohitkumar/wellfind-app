import type { ModuleKey } from '@/lib/hooks/use-permissions';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Award, ChevronRight, Close, Flask, LogOut, Mail, Shuffle, TrendingUp, UserRound, Users, Wallet, Website } from '@/components/ui/icons';
import { COLORS, prettify } from '@/components/wf';
import { logoutRequest } from '@/features/auth/api';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { usePermissions } from '@/lib/hooks/use-permissions';

type Item = { label: string; sub: string; href: string; module?: ModuleKey; icon: React.ComponentType<any> };
type Group = { title: string; items: Item[] };

/** Everything that is not in the bottom bar. Same sections as the web sidebar. */
export const MENU_GROUPS: Group[] = [
  {
    title: 'Operations',
    items: [
      { label: 'Tests', sub: 'Aptitude tests and scores', href: '/admin/tests', module: 'tests', icon: Flask },
      { label: 'Allocation', sub: 'Match students with teachers', href: '/admin/allocations', module: 'allocation', icon: Shuffle },
      { label: 'Mail', sub: 'Email delivery logs', href: '/admin/mail', module: 'mail', icon: Mail },
      { label: 'Users', sub: 'Staff, teachers and roles', href: '/admin/users', module: 'users', icon: Users },
    ],
  },
  {
    title: 'Payout',
    items: [
      { label: 'Student Payments', sub: 'Fees and receipts', href: '/admin/student-payments', module: 'payments', icon: Wallet },
      { label: 'Teacher Payments', sub: 'Registration and monthly payouts', href: '/admin/teacher-payments', module: 'payments', icon: Award },
      { label: 'Billing & Reports', sub: 'Inflows, payouts and margin', href: '/admin/reports', module: 'payments', icon: TrendingUp },
    ],
  },
  {
    title: 'Analytics',
    items: [{ label: 'Google Analytics', sub: 'Traffic, channels and devices', href: '/admin/analytics', module: 'analytics', icon: Website }],
  },
  {
    title: 'Account',
    items: [{ label: 'My Profile', sub: 'Photo and basic details', href: '/admin/profile', icon: UserRound }],
  },
];

export function useSignOut() {
  const router = useRouter();
  const qc = useQueryClient();
  const signOut = useAuthStore.use.signOut();
  const run = async () => {
    await logoutRequest().catch(() => undefined);
    qc.clear();
    signOut();
    router.replace('/login');
  };
  return () => {
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (typeof window === 'undefined' || window.confirm('Are you sure you want to log out?'))
        void run();
      return;
    }
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => void run() },
    ]);
  };
}

export function AdminMoreSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { can, user } = usePermissions();
  const confirmSignOut = useSignOut();

  const groups = MENU_GROUPS.map(g => ({ ...g, items: g.items.filter(i => !i.module || can(i.module)) })).filter(g => g.items.length);
  const go = (href: string) => {
    onClose();
    router.push(href as any);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.handle} />
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Menu</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {user?.name || user?.email}
              {' '}
              ·
              {' '}
              {prettify(user?.role)}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close menu"><Close color={COLORS.muted} size={22} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
          {groups.map(g => (
            <View key={g.title} style={{ marginBottom: 6 }}>
              <Text style={styles.section}>{g.title}</Text>
              {g.items.map((i) => {
                const Icon = i.icon;
                return (
                  <Pressable key={i.href} onPress={() => go(i.href)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F1F5F9' }]}>
                    <View style={styles.icon}><Icon color={COLORS.navy} size={18} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.label}>{i.label}</Text>
                      <Text style={styles.rowSub}>{i.sub}</Text>
                    </View>
                    <ChevronRight color="#94A3B8" size={18} />
                  </Pressable>
                );
              })}
            </View>
          ))}
          <Pressable
            onPress={() => {
              onClose();
              confirmSignOut();
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#FEF2F2' }]}
          >
            <View style={[styles.icon, { backgroundColor: '#FEE2E2' }]}><LogOut color={COLORS.danger} size={18} /></View>
            <Text style={[styles.label, { color: COLORS.danger }]}>Log out</Text>
          </Pressable>
          <Text style={styles.footer}>Powered by Builder Studio</Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8, maxHeight: '82%' },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  section: { fontSize: 11, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 10, marginBottom: 4, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 12 },
  icon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  rowSub: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  footer: { textAlign: 'center', fontSize: 11, color: '#94A3B8', marginTop: 14 },
});
