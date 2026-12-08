/* eslint-disable max-lines-per-function */
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Button, Card, Chips, COLORS, Field, formatDateTime, InfoRow, prettify, QueryState, Screen, SectionTitle } from '@/components/wf';
import { OnlineTestCard } from '@/features/teacher/entry-tests/online-test-card';
import { getErrorMessage } from '@/lib/api/client';
import { usePermissions } from '@/lib/hooks/use-permissions';
import { usePublishedPapers, useTest, useTesters, useUpdateTest } from '../tests-api';
import { PAY_TONE, TEST_TONE } from './tests-screen';

const LEVEL_TONE: Record<string, 'ok' | 'info' | 'warn' | 'danger'> = { excellent: 'ok', good: 'info', average: 'warn', needs_support: 'danger' };

/** "2026-11-25 16:30" -> ISO, or null when it is not a date. */
function toIso(text: string) {
  const d = new Date(text.trim().replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
function toLocalInput(iso?: string | null) {
  if (!iso)
    return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function TestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const testId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { can } = usePermissions();
  const writable = can('tests', 'write');
  const q = useTest(testId);
  const testers = useTesters();
  const papers = usePublishedPapers();
  const update = useUpdateTest();
  const t = q.data;

  const [when, setWhen] = React.useState<string | null>(null);
  const [venue, setVenue] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<string | null>(null);
  const [payRef, setPayRef] = React.useState('');
  const [rep, setRep] = React.useState<Record<string, string>>({});

  const run = (body: Record<string, unknown>, ok: string) =>
    update.mutate(
      { id: testId, body },
      {
        onSuccess: () => showMessage({ message: ok, type: 'success' }),
        onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
      },
    );

  const val = (k: string, saved?: string | number | null) => rep[k] ?? (saved === null || saved === undefined ? '' : String(saved));
  const saveReport = (finish: boolean) => {
    const num = (k: string) => (val(k, (t?.report as any)?.[k]) === '' ? undefined : Number(val(k, (t?.report as any)?.[k])));
    const report: Record<string, unknown> = {};
    for (const k of ['iqScore', 'creativityScore', 'academicScore', 'hoursPerWeek']) {
      const n = num(k);
      if (n !== undefined)
        report[k] = n;
    }
    for (const k of ['strengths', 'improvementAreas', 'recommendation', 'testerNotes']) report[k] = val(k, (t?.report as any)?.[k]);
    run(finish ? { report, status: 'report_ready' } : { report }, finish ? 'Report published.' : 'Report saved.');
  };

  const done = t?.status === 'report_ready' || t?.status === 'cancelled';
  const paid = t ? ['paid', 'waived'].includes(t.payment.status) : false;
  const whenValue = when ?? toLocalInput(t?.scheduledAt);
  const venueValue = venue ?? t?.venue ?? '';
  const noteValue = note ?? t?.schedulingNote ?? '';

  const saveSchedule = (status?: string) => {
    const iso = whenValue ? toIso(whenValue) : null;
    if (whenValue && !iso) {
      showMessage({ message: 'Use date format YYYY-MM-DD HH:mm', type: 'warning' });
      return;
    }
    run(
      { scheduledAt: iso, venue: venueValue, schedulingNote: noteValue, ...(status ? { status } : {}) },
      status ? 'Test scheduled.' : 'Schedule saved.',
    );
  };

  return (
    <Screen title="Test details" subtitle={t?.student?.name} onBack={() => router.back()} refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottomInset={insets.bottom + 24}>
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={!t}>
        {t && (
          <>
            <Card>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                <Badge label={prettify(t.status)} tone={TEST_TONE[t.status] ?? 'muted'} />
                <Badge label={`${t.mode === 'physical' ? 'Physical' : 'Digital'} · ₹${t.fee}`} tone="muted" />
                <Badge label={`Payment ${t.payment.status}`} tone={PAY_TONE[t.payment.status] ?? 'muted'} />
              </View>
              <InfoRow label="Student" value={t.student?.name} />
              <InfoRow label="Class" value={t.student?.studentClass} />
              <InfoRow label="Phone" value={t.student?.phoneNumber} />
              <InfoRow label="Subjects" value={t.student?.subjects?.join(', ')} />
              <InfoRow label="Locality" value={t.student?.locality} />
              {t.studentEnquiryId ? <Button label="Open enquiry" variant="outline" onPress={() => router.push(`/admin/enquiry/${t.studentEnquiryId}` as any)} style={{ marginTop: 8 }} /> : null}
            </Card>

            <SectionTitle>Payment</SectionTitle>
            <Card>
              <InfoRow label="Status" value={prettify(t.payment.status)} />
              <InfoRow label="Paid at" value={formatDateTime(t.payment.paidAt)} />
              <InfoRow label="Reference" value={t.payment.reference} />
              {writable && !done && (
                <>
                  <Field label="Payment reference (optional)" value={payRef} onChangeText={setPayRef} placeholder="UPI / receipt no." />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button label="Mark paid" style={{ flex: 1 }} loading={update.isPending} onPress={() => run({ paymentStatus: 'paid', ...(payRef ? { paymentReference: payRef } : {}) }, 'Marked as paid.')} />
                    <Button label="Waive" variant="outline" style={{ flex: 1 }} onPress={() => run({ paymentStatus: 'waived' }, 'Fee waived.')} />
                    {t.payment.status !== 'pending' && <Button label="Pending" variant="outline" style={{ flex: 1 }} onPress={() => run({ paymentStatus: 'pending' }, 'Set to pending.')} />}
                  </View>
                </>
              )}
            </Card>

            <SectionTitle>Schedule</SectionTitle>
            <Card>
              <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.muted, marginBottom: 6 }}>Teacher</Text>
              {writable && !done
                ? (
                    <Chips
                      options={[{ label: 'Unassigned', value: '' }, ...(testers.data ?? []).map(x => ({ label: x.name, value: String(x.id) }))]}
                      value={t.tester ? String(t.tester.id) : ''}
                      onChange={v => run({ tester: v ? Number(v) : null }, 'Teacher updated.')}
                    />
                  )
                : (
                    <InfoRow label="Teacher" value={t.tester?.email} />
                  )}
              <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.muted, marginBottom: 6 }}>Question paper</Text>
              {writable && !done
                ? (
                    <Chips
                      options={[
                        { label: 'None', value: '' },
                        ...(papers.data ?? [])
                          .filter(p => (p.mode === 'both' || p.mode === t.mode) && (p.studentClass === 'All Classes' || p.studentClass === t.student?.studentClass))
                          .map(p => ({ label: `${p.code} · ${p.title}`, value: String(p.id) })),
                      ]}
                      value={t.questionPaperId ? String(t.questionPaperId) : ''}
                      onChange={v => run({ questionPaper: v ? Number(v) : null }, 'Question paper updated.')}
                    />
                  )
                : (
                    <InfoRow label="Question paper" value={t.questionPaper ? `${t.questionPaper.code} · ${t.questionPaper.title}` : null} />
                  )}
              {writable && !done
                ? (
                    <>
                      <Field label="Date & time (YYYY-MM-DD HH:mm)" value={whenValue} onChangeText={setWhen} placeholder="2026-11-25 16:30" />
                      {t.mode === 'physical' && <Field label="Venue / address" value={venueValue} onChangeText={setVenue} multiline />}
                      <Field label="Note for the family" value={noteValue} onChangeText={setNote} multiline />
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Button label="Save" variant="outline" style={{ flex: 1 }} onPress={() => saveSchedule()} />
                        {t.status === 'requested' && <Button label="Schedule test" style={{ flex: 1 }} disabled={!paid} onPress={() => saveSchedule('scheduled')} />}
                      </View>
                      {t.status === 'requested' && !paid && <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: 6 }}>Payment must be paid or waived before scheduling.</Text>}
                    </>
                  )
                : (
                    <>
                      <InfoRow label="When" value={formatDateTime(t.scheduledAt)} />
                      <InfoRow label="Venue" value={t.venue} />
                      <InfoRow label="Note" value={t.schedulingNote} />
                    </>
                  )}
            </Card>

            {t.mode === 'digital' && (t.status === 'scheduled' || t.status === 'conducted') && (
              <OnlineTestCard info={t.onlineTest} paper={t.questionPaper} linkPath={`/api/admin/enquiry-tests/${t.id}/online-link`} canSend={writable} onSent={() => void q.refetch()} />
            )}

            {writable && t.mode === 'digital' && t.status === 'scheduled' && <Button label="Mark test as conducted" loading={update.isPending} onPress={() => run({ status: 'conducted' }, 'Marked as conducted.')} style={{ marginTop: 12 }} />}

            {(t.status === 'conducted' || t.status === 'report_ready') && (
              <>
                <SectionTitle>Test report</SectionTitle>
                <Card>
                  {t.status === 'report_ready' && t.report
                    ? (
                        <>
                          {(['iq', 'creativity', 'academic'] as const).map((k) => {
                            const score = t.report![`${k}Score` as const];
                            const level = t.report![`${k}Level` as const];
                            return (
                              <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
                                <Text style={{ color: COLORS.text, fontWeight: '600', textTransform: 'capitalize' }}>{k === 'iq' ? 'IQ' : k}</Text>
                                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                                  <Text style={{ fontWeight: '800', color: COLORS.text }}>
                                    {score ?? '—'}
                                    /100
                                  </Text>
                                  {level ? <Badge label={prettify(level)} tone={LEVEL_TONE[level] ?? 'muted'} /> : null}
                                </View>
                              </View>
                            );
                          })}
                          {(t.report.extraScores ?? []).map(x => <InfoRow key={x.label} label={x.label} value={`${x.score}/100`} />)}
                          <InfoRow label="Hours / week" value={t.report.hoursPerWeek} />
                          <InfoRow label="Strengths" value={t.report.strengths} />
                          <InfoRow label="Improvement areas" value={t.report.improvementAreas} />
                          <InfoRow label="Guidance" value={t.report.recommendation} />
                          <InfoRow label="Teacher notes" value={t.report.testerNotes} />
                          <InfoRow label="Published" value={formatDateTime(t.report.reportedAt)} />
                        </>
                      )
                    : t.mode === 'physical'
                      ? <Text style={{ color: COLORS.muted }}>The allocated teacher enters the result. It appears here once submitted.</Text>
                      : writable
                        ? (
                            <>
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                <View style={{ flex: 1 }}><Field label="IQ /100" keyboardType="numeric" value={val('iqScore', t.report?.iqScore)} onChangeText={v => setRep(r => ({ ...r, iqScore: v }))} /></View>
                                <View style={{ flex: 1 }}><Field label="Creativity /100" keyboardType="numeric" value={val('creativityScore', t.report?.creativityScore)} onChangeText={v => setRep(r => ({ ...r, creativityScore: v }))} /></View>
                                <View style={{ flex: 1 }}><Field label="Academic /100" keyboardType="numeric" value={val('academicScore', t.report?.academicScore)} onChangeText={v => setRep(r => ({ ...r, academicScore: v }))} /></View>
                              </View>
                              <Field label="Hours per week suggested" keyboardType="numeric" value={val('hoursPerWeek', t.report?.hoursPerWeek)} onChangeText={v => setRep(r => ({ ...r, hoursPerWeek: v }))} />
                              <Field label="Strengths" multiline value={val('strengths', t.report?.strengths)} onChangeText={v => setRep(r => ({ ...r, strengths: v }))} />
                              <Field label="Improvement areas" multiline value={val('improvementAreas', t.report?.improvementAreas)} onChangeText={v => setRep(r => ({ ...r, improvementAreas: v }))} />
                              <Field label="Guidance for the teacher" multiline value={val('recommendation', t.report?.recommendation)} onChangeText={v => setRep(r => ({ ...r, recommendation: v }))} />
                              <Field label="Tester notes (internal)" multiline value={val('testerNotes', t.report?.testerNotes)} onChangeText={v => setRep(r => ({ ...r, testerNotes: v }))} />
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                <Button label="Save draft" variant="outline" style={{ flex: 1 }} loading={update.isPending} onPress={() => saveReport(false)} />
                                <Button label="Publish report" style={{ flex: 1 }} loading={update.isPending} onPress={() => saveReport(true)} />
                              </View>
                            </>
                          )
                        : (
                            <Text style={{ color: COLORS.muted }}>The report is still being prepared.</Text>
                          )}
                </Card>
              </>
            )}

            {writable && !done && <Button label="Cancel test" variant="dangerOutline" style={{ marginTop: 12 }} onPress={() => run({ status: 'cancelled' }, 'Test cancelled.')} />}

            <SectionTitle>History</SectionTitle>
            <Card>
              {t.history.length === 0
                ? <Text style={{ color: COLORS.muted }}>No activity yet.</Text>
                : [...t.history].reverse().map((h, i) => (
                    <View key={`${h.at}-${i}`} style={{ paddingVertical: 5 }}>
                      <Text style={{ fontWeight: '600', color: COLORS.text, fontSize: 13 }}>
                        {prettify(h.type)}
                        {h.note ? ` — ${h.note}` : ''}
                      </Text>
                      <Text style={{ fontSize: 11, color: COLORS.muted }}>{formatDateTime(h.at)}</Text>
                    </View>
                  ))}
            </Card>
          </>
        )}
      </QueryState>
    </Screen>
  );
}
