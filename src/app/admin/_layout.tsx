import { Redirect, Stack } from 'expo-router';
import * as React from 'react';

import { fetchMe } from '@/features/auth/api';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { isAdminRole } from '@/lib/auth/utils';

export default function AdminLayout() {
  const status = useAuthStore.use.status();
  const user = useAuthStore.use.user();
  const setUser = useAuthStore.use.setUser();

  // Pull fresh permissions whenever the admin area opens.
  React.useEffect(() => {
    if (status !== 'signIn')
      return;
    fetchMe().then(u => u && setUser({ ...u })).catch(() => undefined);
  }, [status, setUser]);

  if (status === 'signOut') {
    return <Redirect href="/login" />;
  }
  if (status === 'signIn' && !isAdminRole(user?.role)) {
    return <Redirect href="/" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
