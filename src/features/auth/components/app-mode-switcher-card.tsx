import type { AppMode } from '../active-app-mode';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { ArrowRight } from '@/components/ui/icons';
import { getErrorMessage } from '@/lib/api/client';
import { getUserAppRoles, setActiveAppMode } from '../active-app-mode';
import { addAppRoleRequest } from '../api';
import { useAuthStore } from '../use-auth-store';

/**
 * Shown in both Teacher Profile and Parent/Student Profile so a user can switch
 * between modes or join the other role using the exact same phone/email & password.
 */
export function AppModeSwitcherCard({ currentMode }: { currentMode: AppMode }) {
  const router = useRouter();
  const user = useAuthStore.use.user();
  const setUser = useAuthStore.use.setUser();
  const [busy, setBusy] = React.useState(false);

  const targetMode: AppMode = currentMode === 'teacher' ? 'student' : 'teacher';
  const appRoles = getUserAppRoles(user);
  const alreadyJoined = appRoles.includes(targetMode);

  const title = alreadyJoined
    ? (targetMode === 'teacher' ? 'Switch to Teacher Mode' : 'Switch to Parent / Student Mode')
    : (targetMode === 'teacher' ? 'Join as a Teacher' : 'Join as Parent / Student');

  const subtitle = alreadyJoined
    ? (targetMode === 'teacher'
        ? 'Open your Teacher Dashboard with the same account.'
        : 'Open your Parent / Student Dashboard with the same account.')
    : (targetMode === 'teacher'
        ? 'Use this same phone number & login to start teaching on Wellfind.'
        : 'Use this same phone number & login to find a tutor for yourself or your child.');

  const handlePress = async () => {
    if (busy)
      return;
    if (alreadyJoined) {
      setActiveAppMode(targetMode);
      router.replace(targetMode === 'student' ? '/parent' : '/');
      return;
    }
    setBusy(true);
    try {
      const res = await addAppRoleRequest(targetMode);
      if (res.user)
        setUser(res.user);
      setActiveAppMode(targetMode);
      showMessage({
        message: targetMode === 'teacher' ? 'Quick Teacher setup — basic info pre-filled!' : 'Quick Student setup — basic info pre-filled!',
        type: 'success',
      });
      router.push(targetMode === 'student' ? '/join-role/student' : '/join-role/teacher');
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      onPress={() => void handlePress()}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.textCol}>
        <Text style={styles.badge}>{alreadyJoined ? 'Multi-Role Account' : 'Same Phone & Login'}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{subtitle}</Text>
      </View>
      <View style={styles.iconCircle}>
        {busy
          ? <ActivityIndicator size="small" color="#FFFFFF" />
          : <ArrowRight width={16} height={16} color="#FFFFFF" />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  textCol: { flex: 1, gap: 3 },
  badge: { fontSize: 10.5, fontWeight: '700', color: '#0F766E', textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 12, color: '#475569', lineHeight: 16 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 99,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
