/* eslint-disable max-lines-per-function */
import type { DateRange } from '../api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Award,
  ChevronRight,
  ClipboardList,
  Flask,
  Link2,
  ShieldCheck,
  Wallet,
} from '@/components/ui/icons';
import {
  Card,
  COLORS,
  QueryState,
  Screen,
  SectionTitle,
  StatCard,
  StatusBadge,
} from '@/components/wf';
import { BarChart, DonutChart, TrendAreaChart } from '@/components/wf/charts';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { getErrorMessage } from '@/lib/api/client';
import { usePermissions } from '@/lib/hooks/use-permissions';
import { useCrmDashboardData } from '../api';

const DATE_RANGES: { key: DateRange; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const QUICK_ACTIONS = [
  {
    label: 'Review Student Enquiries',
    desc: 'Incoming parent & student requests',
    path: '/admin/enquiries',
    module: 'student_inquiries',
    icon: ClipboardList,
    color: '#0284C7',
    bgColor: '#E0F2FE',
  },
  {
    label: 'Review Teacher Applications',
    desc: 'Applications, shortlisting & KYC',
    path: '/admin/enquiries?type=teacher',
    module: 'teacher_inquiries',
    icon: Award,
    color: '#7C3AED',
    bgColor: '#EDE9FE',
  },
  {
    label: 'Aptitude Tests',
    desc: 'Teacher evaluations & test scores',
    path: '/admin/tests',
    module: 'tests',
    icon: Flask,
    color: '#D97706',
    bgColor: '#FEF3C7',
  },
  {
    label: 'Teacher Allocations',
    desc: 'Match students with verified tutors',
    path: '/admin/allocations',
    module: 'allocation',
    icon: Link2,
    color: '#0D9488',
    bgColor: '#CCFBF1',
  },
  {
    label: 'User Accounts & Roles',
    desc: 'Staff permissions & super admins',
    path: '/admin/users',
    module: 'users',
    icon: ShieldCheck,
    color: '#2563EB',
    bgColor: '#DBEAFE',
  },
  {
    label: 'Financial Reports & Payouts',
    desc: 'Student fees, payouts & margin',
    path: '/admin/reports',
    module: 'payments',
    icon: Wallet,
    color: '#059669',
    bgColor: '#D1FAE5',
  },
] as const;

export function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore.use.user();
  const { can } = usePermissions();
  const [dateRange, setDateRange] = React.useState<DateRange>('30d');

  const q = useCrmDashboardData(dateRange);
  const d = q.data;
  const m = d?.metrics;

  const userName = user?.name || (user?.email ? user.email.split('@')[0] : 'Admin');

  return (
    <Screen
      title={`Hello, ${userName}`}
      titleStyle={styles.headerTitle}
      subtitle="Admin Portal"
      subtitleStyle={styles.headerSubtitle}
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
      bottomInset={insets.bottom + 80}
    >
      {/* Date Range Filter Chips */}
      <View style={styles.filterRow}>
        <View style={styles.chipsContainer}>
          {DATE_RANGES.map((r) => {
            const active = dateRange === r.key;
            return (
              <Pressable
                key={r.key}
                onPress={() => setDateRange(r.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => q.refetch()} style={styles.refreshBtn}>
          <Text style={styles.refreshBtnText}>↻ Refresh</Text>
        </Pressable>
      </View>

      <QueryState
        isLoading={q.isLoading}
        error={q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => q.refetch()}
      >
        {/* CRM Operations 8 Core Metric Cards */}
        <SectionTitle>Key Operations Metrics</SectionTitle>
        <View style={styles.metricGrid}>
          <StatCard
            label="Total Students"
            value={m?.totalStudents ?? 0}
            tone="info"
            helper="Live CRM records"
          />
          <StatCard
            label="Active Students"
            value={m?.activeStudents ?? 0}
            tone="ok"
            helper="Enrolled / in progress"
          />
          <StatCard
            label="Total Teachers"
            value={m?.totalTeachers ?? 0}
            tone="info"
            helper="Approved profiles source"
          />
          <StatCard
            label="Active Teachers"
            value={m?.activeTeachers ?? 0}
            tone="ok"
            helper={`${m?.approvedTeachersCount ?? 0} approved`}
          />
          <StatCard
            label="Active Studies"
            value={m?.activeStudies ?? 0}
            tone="info"
            helper="Allocated students"
          />
          <StatCard
            label="Students Awaiting"
            value={m?.studentsAwaiting ?? 0}
            tone="warn"
            helper="Unallocated status"
          />
          <StatCard
            label="Today's Enquiries"
            value={m?.todayEnquiries ?? 0}
            tone="info"
            helper="Received today"
          />
          <StatCard
            label="Pending Enquiries"
            value={m?.pendingEnquiries ?? 0}
            tone="warn"
            helper="New or in progress"
          />
        </View>

        {/* 7-Day Daily Enquiry Trend Chart */}
        <SectionTitle>Daily Enquiry Trend</SectionTitle>
        <Card>
          <Text style={styles.cardHeader}>Enquiries Received (Last 7 Days)</Text>
          <TrendAreaChart points={d?.trendDays ?? []} height={160} color={COLORS.teal} />
        </Card>

        {/* Students by Class Distribution */}
        <SectionTitle>Students by Class</SectionTitle>
        <Card>
          <Text style={styles.cardHeader}>Academic Class Distribution</Text>
          <BarChart items={d?.classDistribution ?? []} maxBars={13} />
        </Card>

        {/* Students by Board Donut Chart */}
        <SectionTitle>Students by Education Board</SectionTitle>
        <Card>
          <Text style={styles.cardHeader}>Board Categories</Text>
          <DonutChart
            segments={d?.boardDistribution ?? []}
            centerLabel="Students"
            centerValue={m?.totalStudents ?? 0}
          />
        </Card>

        {/* Recent Enquiries Section */}
        <SectionTitle>Recent Enquiries</SectionTitle>
        {(!d?.recentEnquiries || d.recentEnquiries.length === 0)
          ? (
              <Card>
                <Text style={{ color: COLORS.muted, textAlign: 'center', paddingVertical: 12 }}>
                  No recent enquiries for this period.
                </Text>
              </Card>
            )
          : (
              d.recentEnquiries.map(enq => (
                <Card
                  key={enq.id}
                  onPress={() => router.push(`/admin/enquiry/${enq.id}` as any)}
                >
                  <View style={styles.enquiryRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.enquiryName}>{enq.name || 'Anonymous'}</Text>
                      <Text style={styles.enquiryMeta}>
                        {enq.studentClass || 'Class not specified'}
                        {' '}
                        •
                        {Array.isArray(enq.subjects) ? enq.subjects.join(', ') : enq.subjects || 'General'}
                      </Text>
                      <Text style={styles.enquiryDate}>
                        {enq.createdAt ? new Date(enq.createdAt).toLocaleDateString('en-IN') : 'Recent'}
                      </Text>
                    </View>
                    <StatusBadge status={enq.enquiryStatus} />
                  </View>
                </Card>
              ))
            )}

        {/* Quick Actions Hub */}
        <SectionTitle>Quick Actions</SectionTitle>
        <View style={styles.quickActionsContainer}>
          {QUICK_ACTIONS.filter(a => can(a.module as any)).map((a) => {
            const Icon = a.icon;
            return (
              <Card
                key={a.path}
                onPress={() => router.push(a.path as any)}
                style={styles.actionCard}
              >
                <View style={styles.actionRow}>
                  <View style={[styles.actionIconWrap, { backgroundColor: a.bgColor }]}>
                    <Icon color={a.color} size={20} />
                  </View>
                  <View style={styles.actionTextWrap}>
                    <Text style={styles.actionLabel}>{a.label}</Text>
                    <Text style={styles.actionDesc}>{a.desc}</Text>
                  </View>
                  <ChevronRight color="#94A3B8" size={18} />
                </View>
              </Card>
            );
          })}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 8,
  },
  chipsContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 7,
  },
  chipActive: {
    backgroundColor: COLORS.teal,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.muted,
    fontFamily: 'Inter',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  refreshBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.teal,
    fontFamily: 'Inter',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5EEAD4',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  actionCard: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 0,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextWrap: {
    flex: 1,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'Inter',
  },
  actionDesc: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
    fontFamily: 'Inter',
  },
  quickActionsContainer: {
    gap: 10,
    marginBottom: 8,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  cardHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
    fontFamily: 'Inter',
  },
  enquiryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  enquiryName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    fontFamily: 'Inter',
  },
  enquiryMeta: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
    fontFamily: 'Inter',
  },
  enquiryDate: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
    fontFamily: 'Inter',
  },
});
