import { useLocalSearchParams } from 'expo-router';
import * as React from 'react';

import { ProgressDetailScreen } from '@/features/smart-tracking/progress-detail-screen';

export default function TeacherSyllabusRoute() {
  const { demoRequestId } = useLocalSearchParams<{ demoRequestId: string }>();
  return <ProgressDetailScreen demoRequestId={Number(demoRequestId) || 0} mode="syllabus" />;
}
