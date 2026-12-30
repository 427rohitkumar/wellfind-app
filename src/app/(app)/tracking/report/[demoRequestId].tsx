import { useLocalSearchParams } from 'expo-router';
import * as React from 'react';
import { MonthlyReportDetailScreen } from '@/features/smart-tracking/monthly-report-detail-screen';

export default function TeacherMonthlyReportRoute() {
  const { demoRequestId } = useLocalSearchParams<{ demoRequestId: string }>();
  const id = Number(demoRequestId || 0);
  return <MonthlyReportDetailScreen demoRequestId={id} />;
}
