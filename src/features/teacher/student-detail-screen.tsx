import type { StudentDetail } from './teaching-api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { Linking, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Card, Chips, COLORS, formatDate, InfoRow, prettify, QueryState, Screen, SectionTitle, StatCard, StatusBadge } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { RespondButtons } from './respond-buttons';
import { CalendarTab, TimetableTab, WorkTab } from './student-tabs';
import { DAYS, fmtTime, useStudentDetail } from './teaching-api';

const TABS = [
  { label: 'Overview', value: 'overview' },
  { label: 'Timetable', value: 'timetable' },
  { label: 'Calendar', value: 'calendar' },
  { label: 'Assignments & tests', value: 'work' },
  { label: 'Test report', value: 'assessment' },
];
const LEVEL_TONE: Record<string, 'ok' | 'info' | 'warn' | 'danger'> = { excellent: 'ok', good: 'info', average: 'warn', needs_support: 'danger' };

/** One allocated student: what to teach, timetable, classes, assignments and the assessment report. */
export function TeacherStudentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const allocId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = React.useState('overview');
  const q = useStudentDetail(allocId);
  const d = q.data;

  return (
    <Screen title={d?.student.name ?? 'Student'} subtitle={d ? `${d.subject} · ${d.student.studentClass}` : undefined} onBack={() => router.back()} refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottomInset={insets.bottom + 30}>
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={!d}>
        {d && (
          <>
            {d.status === 'assigned' && (
              <Card>
                <Text style={{ fontWeight: '700', color: COLORS.text }}>New allocation</Text>
                <Text style={{ color: COLORS.muted, fontSize: 12, marginVertical: 4 }}>Accept it to see the parent contact, set the timetable and record classes and work.</Text>
                <RespondButtons id={d.id} studentName={d.student.name} />
              </Card>
            )}
            <Chips options={TABS} value={tab} onChange={setTab} />
            {tab === 'overview' && <Overview d={d} />}
            {tab === 'timetable' && <TimetableTab key={d.timetable.length + d.status} id={allocId} detail={d} />}
            {tab === 'calendar' && <CalendarTab id={allocId} detail={d} />}
            {tab === 'work' && <WorkTab id={allocId} detail={d} />}
            {tab === 'assessment' && <Assessment d={d} />}
          </>
        )}
      </QueryState>
    </Screen>
  );
}

function Overview({ d }: { d: StudentDetail }) {
  const s = d.student;
  const wants = [...s.subjects, ...(s.customSubject ? [s.customSubject] : [])].join(', ');
  const place = s.customLocality ? `${s.locality} (${s.customLocality})` : s.locality;
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
        <StatCard label="Classes taught" value={d.stats.taught} tone="ok" helper={`${d.stats.missed} missed`} />
        <StatCard label="Upcoming" value={d.stats.upcoming} tone="info" />
        <StatCard label="Work pending" value={d.stats.pendingWork} tone="warn" />
        <StatCard label="Graded" value={d.stats.gradedWork} />
      </View>
      <SectionTitle>What to teach</SectionTitle>
      <Card>
        <View style={{ marginBottom: 6 }}><StatusBadge status={d.status} /></View>
        <InfoRow label="Subject" value={d.subject} />
        <InfoRow label="Student wants" value={wants} />
        <InfoRow label="Class" value={s.studentClass} />
        <InfoRow label="Preferred timing" value={s.preferredTiming} />
        <InfoRow label="Learning notes" value={s.learningNotes} />
        <InfoRow label="Note from Wellfind" value={d.notes} />
      </Card>
      <SectionTitle>Weekly timetable</SectionTitle>
      <Card>
        {d.timetable.length === 0
          ? <Text style={{ color: COLORS.muted }}>No timetable yet. Set the days and times in the Timetable tab.</Text>
          : DAYS.filter(([k]) => d.timetable.some(t => t.day === k)).map(([k, name]) => (
              <InfoRow key={k} label={name} value={d.timetable.filter(t => t.day === k).map(t => `${fmtTime(t.startTime)} – ${fmtTime(t.endTime)}`).join(', ')} />
            ))}
      </Card>
      <SectionTitle>Student &amp; parent</SectionTitle>
      <Card>
        <InfoRow label="Student" value={s.name} />
        <InfoRow label="Area" value={place} />
        <InfoRow
          label="Full address"
          value={
            s.fullAddress
              ? [s.fullAddress, s.addressLandmark ? `Landmark: ${s.addressLandmark}` : '', s.pincode ? `PIN: ${s.pincode}` : ''].filter(Boolean).join(' · ')
              : d.canRecord
                ? 'Not added yet'
                : 'Shown after you accept'
          }
        />
        <InfoRow label="Parent" value={s.parentName ?? 'Shown after you accept'} />
        {s.phoneNumber
          ? <InfoRow label="Phone" value={s.phoneNumber} />
          : <InfoRow label="Phone" value="Shown after you accept" />}
        {s.phoneNumber ? <Text onPress={() => Linking.openURL(`tel:${s.phoneNumber}`)} style={{ color: COLORS.navy, fontWeight: '700', marginTop: 6 }}>Call parent</Text> : null}
        <InfoRow label="Allocated" value={formatDate(d.allocatedAt)} />
      </Card>
    </>
  );
}

function Assessment({ d }: { d: StudentDetail }) {
  const a = d.assessment;
  if (!a) {
    return <Card><Text style={{ color: COLORS.muted }}>The parent did not take Wellfind&apos;s assessment test for this student, so there is no report. Your own class tests are under Assignments &amp; tests.</Text></Card>;
  }
  if (!a.report) {
    return <Card><Text style={{ color: COLORS.muted }}>{`${prettify(a.mode)} test is ${prettify(a.status).toLowerCase()}. ${a.status === 'conducted' ? 'The report is being written.' : 'The result will appear here when the report is ready.'}`}</Text></Card>;
  }
  const r = a.report;
  const rows = [
    ['IQ level', r.iqScore, r.iqLevel],
    ['Creativity', r.creativityScore, r.creativityLevel],
    ['Academic level', r.academicScore, r.academicLevel],
    ...(r.extraScores ?? []).map(x => [x.label, x.score, x.level ?? ''] as const),
  ] as const;
  return (
    <Card>
      {rows.map(([name, score, level]) => (
        <View key={name} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
          <Text style={{ color: COLORS.text, fontWeight: '600' }}>{name}</Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Text style={{ fontWeight: '800', color: COLORS.text }}>{`${score}/100`}</Text>
            <Badge label={prettify(level)} tone={LEVEL_TONE[level] ?? 'muted'} />
          </View>
        </View>
      ))}
      <InfoRow label="Suggested effort" value={r.hoursPerWeek != null ? `${r.hoursPerWeek} hours / week` : null} />
      <InfoRow label="Guidance for you" value={r.recommendation} />
      <InfoRow label="Strengths" value={r.strengths} />
      <InfoRow label="Areas to improve" value={r.improvementAreas} />
    </Card>
  );
}
