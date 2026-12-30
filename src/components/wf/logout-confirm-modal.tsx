import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { LogOut } from '@/components/ui/icons';

export function LogoutConfirmModal({
  visible,
  busy = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onCancel}>
        <Pressable style={styles.card} onPress={e => e.stopPropagation()}>
          <View style={styles.iconCircle}>
            <LogOut color="#DC2626" size={24} />
          </View>
          <Text style={styles.title}>Log out?</Text>
          <Text style={styles.sub}>
            Are you sure you want to log out of your Wellfind account?
          </Text>
          <View style={styles.btnRow}>
            <Pressable style={styles.cancelBtn} disabled={busy} onPress={onCancel}>
              <Text style={styles.cancelTxt}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.logoutBtn, busy && styles.btnDisabled]} disabled={busy} onPress={onConfirm}>
              <Text style={styles.logoutTxt}>{busy ? 'Logging out...' : 'Log out'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 14,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 999,
    backgroundColor: '#FEE2E2',
    borderWidth: 4,
    borderColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#101D36', marginBottom: 6 },
  sub: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19, marginBottom: 20 },
  btnRow: { flexDirection: 'row', gap: 10, width: '100%' },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelTxt: { color: '#334155', fontSize: 13.5, fontWeight: '700' },
  logoutBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  logoutTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  btnDisabled: { opacity: 0.6 },
});
