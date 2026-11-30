/* eslint-disable max-lines-per-function */
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ChevronRight,
  ClipboardList,
  Clock,
  Close,
  Flask,
  Landmark,
  LogOut,
  UserRound,
  Wallet,
} from '@/components/ui/icons';
import { COLORS, prettify } from '@/components/wf';
import { useSignOut } from '@/features/admin/admin-menu';
import { useAuthStore } from '@/features/auth/use-auth-store';

/** The "⋯" sheet of the teacher app: everything that is not in the bottom bar. */
export function TeacherMoreSheet({
  visible,
  onClose,
  isApproved = false,
}: {
  visible: boolean;
  onClose: () => void;
  isApproved?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore.use.user();
  const confirmSignOut = useSignOut();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.handle} />
        <View style={styles.head}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Menu</Text>
            <Text style={styles.sub} numberOfLines={1}>{`${user?.name || user?.email} · ${prettify(user?.role)}`}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close menu"><Close color={COLORS.muted} size={22} /></Pressable>
        </View>

        {isApproved
          ? (
              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/application' as any);
                }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F1F5F9' }]}
              >
                <View style={styles.icon}><ClipboardList color={COLORS.navy} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Application Status</Text>
                  <Text style={styles.rowSub}>View submitted application</Text>
                </View>
                <ChevronRight color="#94A3B8" size={18} />
              </Pressable>
            )
          : (
              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/fees' as any);
                }}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F1F5F9' }]}
              >
                <View style={styles.icon}><Wallet color={COLORS.navy} size={18} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Fees & Registration</Text>
                  <Text style={styles.rowSub}>Registration fee details</Text>
                </View>
                <ChevronRight color="#94A3B8" size={18} />
              </Pressable>
            )}

        <Pressable
          onPress={() => {
            onClose();
            router.push('/entry-tests' as any);
          }}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F1F5F9' }]}
        >
          <View style={styles.icon}><Flask color={COLORS.navy} size={18} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Entry Tests</Text>
            <Text style={styles.rowSub}>Tests allocated to you and their results</Text>
          </View>
          <ChevronRight color="#94A3B8" size={18} />
        </Pressable>

        <Pressable
          onPress={() => {
            onClose();
            router.push('/history' as any);
          }}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F1F5F9' }]}
        >
          <View style={styles.icon}><Clock color={COLORS.navy} size={18} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Allocation History</Text>
            <Text style={styles.rowSub}>Past and current student allocations</Text>
          </View>
          <ChevronRight color="#94A3B8" size={18} />
        </Pressable>

        <Pressable
          onPress={() => {
            onClose();
            router.push('/payment-details' as any);
          }}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F1F5F9' }]}
        >
          <View style={[styles.icon, { backgroundColor: '#E0F2FE' }]}>
            <Landmark color="#0284C7" size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Payment Details</Text>
            <Text style={styles.rowSub}>Bank accounts & UPI for receiving payouts</Text>
          </View>
          <ChevronRight color="#94A3B8" size={18} />
        </Pressable>

        <Pressable
          onPress={() => {
            onClose();
            router.push('/profile' as any);
          }}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F1F5F9' }]}
        >
          <View style={styles.icon}><UserRound color={COLORS.navy} size={18} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Profile</Text>
            <Text style={styles.rowSub}>Your details</Text>
          </View>
          <ChevronRight color="#94A3B8" size={18} />
        </Pressable>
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
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 12 },
  icon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  rowSub: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  footer: { textAlign: 'center', fontSize: 11, color: '#94A3B8', marginTop: 14 },
});
