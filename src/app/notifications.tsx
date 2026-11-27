import { Redirect } from 'expo-router';
import * as React from 'react';

import { useAuthStore } from '@/features/auth/use-auth-store';
import { NotificationCenterScreen } from '@/features/notifications/notification-center-screen';

export default function NotificationsRoute() {
  const status = useAuthStore.use.status();
  if (status === 'signOut')
    return <Redirect href="/login" />;
  return <NotificationCenterScreen />;
}
