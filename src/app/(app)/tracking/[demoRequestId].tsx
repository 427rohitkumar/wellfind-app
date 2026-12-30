import { useLocalSearchParams } from 'expo-router';
import * as React from 'react';

import { SmartTrackingScreen } from '@/features/smart-tracking/smart-tracking-screen';

export default function TeacherTrackingRoute() {
  const { demoRequestId } = useLocalSearchParams<{ demoRequestId: string }>();
  return <SmartTrackingScreen demoRequestId={Number(demoRequestId) || 0} />;
}
