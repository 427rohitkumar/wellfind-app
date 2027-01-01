import type { StudySessionSummary } from './study-mode-store';
import { useFocusEffect, useRouter } from 'expo-router';
import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path, Rect } from 'react-native-svg';

import {
  formatStudySessionSummary,
  getLastStudySession,
  hasStudyPin,
  isValidFourDigitPin,
  saveStudyPin,
  startActiveStudySession,
  verifyStudyPin,
} from './study-mode-store';

const TIMER_OPTIONS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: '20 min', value: 20 },
  { label: '30 min', value: 30 },
  { label: '45 min', value: 45 },
  { label: 'No Limit', value: null },
];

export function LockIcon({ color = '#338A84', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="4" y="11" width="16" height="10" rx="2" />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </Svg>
  );
}

export function PinUnlockModal({
  visible,
  onSuccess,
  onCancel,
}: {
  visible: boolean;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [pin, setPin] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (visible) {
      setPin('');
      setError('');
    }
  }, [visible]);

  const handleSubmit = () => {
    if (!verifyStudyPin(pin)) {
      setError('Incorrect Parent PIN. Try again.');
      setPin('');
      return;
    }
    setPin('');
    setError('');
    onSuccess();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.modalIconCircle}>
            <LockIcon color="#338A84" size={20} />
          </View>
          <Text style={styles.modalTitle}>Exit Study Mode</Text>
          <Text style={styles.modalSub}>Enter the 4-digit Parent PIN to return to Parent Portal.</Text>
          <TextInput
            style={styles.pinInput}
            value={pin}
            onChangeText={(txt) => {
              setPin(txt.replace(/\D/g, '').slice(0, 4));
              setError('');
            }}
            placeholder="••••"
            placeholderTextColor="#94A3B8"
            keyboardType="number-pad"
            secureTextEntry
            maxLength={4}
            autoFocus
          />
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <View style={styles.modalActions}>
            <Pressable style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelText}>Stay</Text>
            </Pressable>
            <Pressable
              style={[styles.confirmBtn, pin.length !== 4 && { opacity: 0.5 }]}
              disabled={pin.length !== 4}
              onPress={handleSubmit}
            >
              <Text style={styles.confirmText}>Unlock &amp; Exit</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function StudyModeEntryCard({ demoRequestId }: { demoRequestId?: number | null }) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [needsPinSetup, setNeedsPinSetup] = React.useState(() => !hasStudyPin());
  const [pin, setPin] = React.useState('');
  const [confirmPin, setConfirmPin] = React.useState('');
  const [targetMin, setTargetMin] = React.useState<number | null>(30);
  const [error, setError] = React.useState('');
  const [lastSession, setLastSession] = React.useState<StudySessionSummary | null>(() => getLastStudySession());

  useFocusEffect(
    React.useCallback(() => {
      setNeedsPinSetup(!hasStudyPin());
      setLastSession(getLastStudySession());
    }, []),
  );

  const openModal = () => {
    setNeedsPinSetup(!hasStudyPin());
    setPin('');
    setConfirmPin('');
    setError('');
    setModalOpen(true);
  };

  const handleStart = async () => {
    if (needsPinSetup) {
      if (!isValidFourDigitPin(pin)) {
        setError('Please enter a 4-digit Parent PIN.');
        return;
      }
      if (pin !== confirmPin) {
        setError('PINs do not match.');
        return;
      }
      await saveStudyPin(pin);
      showMessage({ message: 'Parent Study PIN saved!', type: 'success' });
    }
    await startActiveStudySession(demoRequestId ?? null, targetMin);
    setModalOpen(false);
    router.push({
      pathname: '/parent/study-mode' as any,
      params: demoRequestId ? { demoRequestId: String(demoRequestId) } : {},
    });
  };

  return (
    <>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.cardTitle}>PIN-Locked Study Mode</Text>
            <Text style={styles.cardSub}>Distraction-free view for your child</Text>
          </View>
          <Pressable style={({ pressed }) => [styles.switchBtn, pressed && { opacity: 0.85 }]} onPress={openModal}>
            <LockIcon color="#FFFFFF" size={14} />
            <Text style={styles.switchBtnText}>Switch to Study Mode</Text>
          </Pressable>
        </View>
        {lastSession
          ? (
              <View style={styles.lastPill}>
                <Text style={styles.lastPillLabel}>Last Study Session</Text>
                <Text style={styles.lastPillText}>{formatStudySessionSummary(lastSession)}</Text>
              </View>
            )
          : null}
      </View>

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalIconCircle}>
              <LockIcon color="#338A84" size={20} />
            </View>
            <Text style={styles.modalTitle}>
              {needsPinSetup ? 'Set 4-Digit Study PIN' : 'Start Study Mode'}
            </Text>
            <Text style={styles.modalSub}>
              {needsPinSetup
                ? 'This PIN prevents your child from exiting Study Mode or opening fees & settings.'
                : 'Choose an optional focus timer before handing over the phone.'}
            </Text>

            {needsPinSetup
              ? (
                  <View style={styles.pinSetupBlock}>
                    <TextInput
                      style={styles.pinInput}
                      value={pin}
                      onChangeText={(txt) => {
                        setPin(txt.replace(/\D/g, '').slice(0, 4));
                        setError('');
                      }}
                      placeholder="New 4-digit PIN"
                      placeholderTextColor="#94A3B8"
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={4}
                    />
                    <TextInput
                      style={styles.pinInput}
                      value={confirmPin}
                      onChangeText={(txt) => {
                        setConfirmPin(txt.replace(/\D/g, '').slice(0, 4));
                        setError('');
                      }}
                      placeholder="Confirm PIN"
                      placeholderTextColor="#94A3B8"
                      keyboardType="number-pad"
                      secureTextEntry
                      maxLength={4}
                    />
                  </View>
                )
              : null}

            <Text style={styles.timerLabel}>Session Timer (Optional)</Text>
            <View style={styles.timerGrid}>
              {TIMER_OPTIONS.map((opt) => {
                const active = targetMin === opt.value;
                return (
                  <Pressable
                    key={opt.label}
                    style={[styles.timerChip, active && styles.timerChipActive]}
                    onPress={() => setTargetMin(opt.value)}
                  >
                    <Text style={[styles.timerChipText, active && styles.timerChipTextActive]}>{opt.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.confirmBtn} onPress={() => void handleStart()}>
                <Text style={styles.confirmText}>Enter Study Mode</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#99F6E4',
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 11.5, color: '#64748B', fontWeight: '500' },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#338A84',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  switchBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  lastPill: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 1,
  },
  lastPillLabel: { fontSize: 9.5, fontWeight: '800', color: '#0F766E', textTransform: 'uppercase', letterSpacing: 0.4 },
  lastPillText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    padding: 22,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    elevation: 8,
  },
  modalIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(51, 138, 132, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 17.5, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  modalSub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', lineHeight: 18 },
  pinSetupBlock: { width: '100%', gap: 8, marginTop: 2 },
  pinInput: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 6,
    textAlign: 'center',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  timerLabel: { alignSelf: 'flex-start', fontSize: 11.5, fontWeight: '700', color: '#475569', marginTop: 4 },
  timerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, width: '100%' },
  timerChip: {
    flexGrow: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  timerChipActive: { backgroundColor: '#338A84', borderColor: '#338A84' },
  timerChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  timerChipTextActive: { color: '#FFFFFF' },
  errorText: { fontSize: 12, fontWeight: '700', color: '#DC2626', textAlign: 'center' },
  modalActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontSize: 13.5, fontWeight: '700', color: '#475569' },
  confirmBtn: { flex: 1.5, backgroundColor: '#338A84', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  confirmText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
});
