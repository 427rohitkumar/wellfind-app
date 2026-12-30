import type { SmartTrackingOverview } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { SimpleBarChart, SimplePieChart } from './monthly-report-detail-screen';

function fmtMonthLabel(monthKey: string): string {
  const [y, m] = (monthKey || '').split('-').map(Number);
  if (!y || !m)
    return monthKey || '';
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function SyllabusIllustration() {
  return (
    <Svg width={72} height={64} viewBox="0 0 92 82" fill="none">
      <Circle cx="46" cy="41" r="36" fill="#CCFBF1" />
      <Rect x="20" y="20" width="44" height="44" rx="8" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2.5" />
      <Path d="M29 33h18M29 42h14M29 51h20" stroke="#99F6E4" strokeWidth="3.5" strokeLinecap="round" />
      <Circle cx="62" cy="54" r="14" fill="#0F766E" stroke="#FFFFFF" strokeWidth="3" />
      <Path d="M56.5 54l3.5 3.5 7.5-7.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="24" cy="18" r="3" fill="#14B8A6" />
      <Circle cx="72" cy="24" r="4" fill="#5EEAD4" />
    </Svg>
  );
}

function TestsIllustration() {
  return (
    <Svg width={72} height={64} viewBox="0 0 92 82" fill="none">
      <Circle cx="46" cy="41" r="36" fill="#E0E7FF" />
      <Rect x="20" y="18" width="46" height="48" rx="8" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2.5" />
      <Rect x="28" y="42" width="7" height="15" rx="2" fill="#A5B4FC" />
      <Rect x="39.5" y="34" width="7" height="23" rx="2" fill="#6366F1" />
      <Rect x="51" y="27" width="7" height="30" rx="2" fill="#4338CA" />
      <Line x1="26" y1="59" x2="60" y2="59" stroke="#C7D2FE" strokeWidth="2" strokeLinecap="round" />
      <Circle cx="66" cy="26" r="11" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.5" />
      <Path d="M66 20.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L66 20.5z" fill="#FFFFFF" />
    </Svg>
  );
}

export function ProgressTab({
  data,
}: {
  data: SmartTrackingOverview;
  onReload?: () => Promise<void>;
}) {
  const router = useRouter();
  const isParent = data.role === 'parent';
  const basePath = isParent ? '/parent/tracking' : '/(app)/tracking';

  const realSubjects = React.useMemo(() => {
    const set = new Set<string>();
    for (const it of data.syllabus.items) {
      const s = (it.subject || '').trim();
      const low = s.toLowerCase();
      if (s && low !== 'all school subjects' && low !== 'all subjects')
        set.add(s);
    }
    return set.size;
  }, [data.syllabus.items]);

  const attPct = data.feeLedger.attendancePercent || 0;
  const pct = data.syllabus.summary.completionPercent || 0;
  const testsCount = data.tests.length;
  const avgPct = testsCount > 0
    ? Math.round(data.tests.reduce((a, t) => a + Number(t.percentage || 0), 0) / testsCount)
    : 0;

  return (
    <View style={styles.splitWrap}>
      {/* Top Card — Compact Monthly Report Preview */}
      <View style={styles.reportShell}>
        <View style={styles.reportHeaderRow}>
          <Text style={styles.reportHeading}>Monthly Report</Text>
          <Text style={styles.reportPeriod}>{fmtMonthLabel(data.monthKey)}</Text>
        </View>

        <View style={styles.reportSplitRow}>
          <View style={styles.reportSplitPane}>
            <SimplePieChart percent={attPct} size={52} stroke={7} label="Attendance" />
          </View>
          <View style={styles.reportSplitDivider} />
          <View style={styles.reportSplitPane}>
            <SimpleBarChart
              height={54}
              bars={[
                { label: 'Att.', value: attPct, color: '#0D9488' },
                { label: 'Syl.', value: pct, color: '#16A34A' },
                { label: 'Tests', value: testsCount > 0 ? avgPct : 0, color: avgPct < 60 && testsCount > 0 ? '#DC2626' : '#0F766E' },
              ]}
            />
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [styles.viewReportBtn, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`${basePath}/report/${data.tuition.id}` as any)}
        >
          <Text style={styles.viewReportBtnText}>View Full Report ›</Text>
        </Pressable>
      </View>

      {/* Middle Card — Syllabus (Compact so all 3 fit in one viewport) */}
      <Pressable
        style={({ pressed }) => [styles.heroCard, styles.syllabusCard, pressed && styles.cardPressed]}
        onPress={() => router.push(`${basePath}/syllabus/${data.tuition.id}` as any)}
        accessibilityRole="button"
        accessibilityLabel="Open Syllabus"
      >
        <View style={styles.cardLeft}>
          <View style={[styles.tagPill, { backgroundColor: '#CCFBF1' }]}>
            <Text style={[styles.tagText, { color: '#0F766E' }]}>SYLLABUS</Text>
          </View>
          <Text style={styles.cardTitle}>Subjects</Text>
          <Text style={styles.cardSub}>
            {realSubjects > 0
              ? `${realSubjects} subject${realSubjects === 1 ? '' : 's'} · ${pct}% completed`
              : 'Add subjects & chapter checklist'}
          </Text>
          <View style={styles.openPill}>
            <Text style={styles.openText}>Open Syllabus ›</Text>
          </View>
        </View>
        <SyllabusIllustration />
      </Pressable>

      {/* Bottom Card — Tests & Scores (Compact so all 3 fit in one viewport) */}
      <Pressable
        style={({ pressed }) => [styles.heroCard, styles.testsCard, pressed && styles.cardPressed]}
        onPress={() => router.push(`${basePath}/tests/${data.tuition.id}` as any)}
        accessibilityRole="button"
        accessibilityLabel="Open Tests and Scores"
      >
        <View style={styles.cardLeft}>
          <View style={[styles.tagPill, { backgroundColor: '#E0E7FF' }]}>
            <Text style={[styles.tagText, { color: '#3730A3' }]}>TESTS</Text>
          </View>
          <Text style={styles.cardTitle}>Tests & Scores</Text>
          <Text style={styles.cardSub}>
            {testsCount > 0
              ? `${testsCount} test${testsCount === 1 ? '' : 's'} · Avg ${avgPct}%`
              : 'Log marks & track weak topics'}
          </Text>
          <View style={[styles.openPill, { backgroundColor: '#4F46E5' }]}>
            <Text style={styles.openText}>Open Tests ›</Text>
          </View>
        </View>
        <TestsIllustration />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  splitWrap: {
    gap: 11,
    paddingTop: 4,
    paddingBottom: 12,
  },
  reportShell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  reportHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reportHeading: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  reportPeriod: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  reportSplitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 2 },
  reportSplitPane: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reportSplitDivider: { width: 1, height: 50, backgroundColor: '#E2E8F0' },
  viewReportBtn: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  viewReportBtnText: { fontSize: 12, fontWeight: '800', color: '#0F766E' },
  heroCard: {
    minHeight: 126,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  syllabusCard: {
    backgroundColor: '#F0FDFA',
    borderColor: '#99F6E4',
  },
  testsCard: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  cardLeft: {
    flex: 1,
    gap: 4,
    alignItems: 'flex-start',
  },
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  tagText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardSub: {
    fontSize: 12,
    lineHeight: 16,
    color: '#475569',
    fontWeight: '500',
  },
  openPill: {
    marginTop: 4,
    backgroundColor: '#0F766E',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  openText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
});
