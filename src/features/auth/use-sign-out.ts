import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Alert, Platform } from 'react-native';

import { logoutRequest } from '@/features/auth/api';
import { useAuthStore } from '@/features/auth/use-auth-store';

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
