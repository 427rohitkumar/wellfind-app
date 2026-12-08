import type { EntryTest } from './api';
import type { ResultValues } from './result-form';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { Alert, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, COLORS, Field, InfoRow, prettify, QueryState, Screen, SectionTitle } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { useMyTest, useSaveTestResult } from './api';
import { OnlineTestCard } from './online-test-card';
import { initialValues, MAIN_SCORES, MAX_EXTRA_SCORES, toReport } from './result-form';

type Setter = React.Dispatch<React.SetStateAction<ResultValues>>;

function ExtraScores({ values, setValues }: { values: ResultValues; setValues: Setter }) {
  const change = (id: number, key: 'label' | 'score', text: string) =>
    setValues(v => ({ ...v, extra: v.extra.map(x => (x.id === id ? { ...x, [key]: text } : x)) }));
  const add = () => setValues(v => ({ ...v, extra: [...v.extra, { id: Math.max(-1, ...v.extra.map(x => x.id)) + 1, label: '', score: '' }] }));
  const remove = (id: number) => setValues(v => ({ ...v, extra: v.extra.filter(x => x.id !== id) }));

  return (
    <>
      <SectionTitle>Other scores (optional)</SectionTitle>
      <Card>
        {values.extra.map((x, i) => (
          <View key={x.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 2 }}><Field accessibilityLabel={`Score ${i + 1} name`} placeholder="e.g. Memory" maxLength={60} value={x.label} onChangeText={t => change(x.id, 'label', t)} /></View>
            <View style={{ flex: 1 }}><Field accessibilityLabel={`Score ${i + 1} out of 100`} placeholder="0-100" keyboardType="numeric" value={x.score} onChangeText={t => change(x.id, 'score', t)} /></View>
            <Button label="✕" variant="dangerOutline" style={{ marginBottom: 12 }} onPress={() => remove(x.id)} />
          </View>
        ))}
        {values.extra.length < MAX_EXTRA_SCORES
          ? <Button label="+ Add a score" variant="outline" onPress={add} />
          : null}
      </Card>
    </>
  );
}

function ResultForm({ test }: { test: EntryTest }) {
  const save = useSaveTestResult(test.id);
  const [values, setValues] = React.useState(() => initialValues(test.report));
  const set = (key: Exclude<keyof ResultValues, 'extra'>) => (text: string) => setValues(v => ({ ...v, [key]: text }));

  const send = (submit: boolean) => {
    const result = toReport(values, submit);
    if ('error' in result) {
      showMessage({ message: result.error, type: 'warning' });
      return;
    }
    const run = () =>
      save.mutate(
        { report: result.report, submit },
        {
          onSuccess: () => showMessage({ message: submit ? 'Result submitted' : 'Draft saved', type: 'success' }),
          onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
        },
      );
    if (!submit) {
      run();
      return;
    }
    Alert.alert('Submit result', 'It cannot be changed afterwards.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Submit', onPress: run },
    ]);
  };

  return (
    <>
      <SectionTitle>Scores (out of 100)</SectionTitle>
      <Card>
        {MAIN_SCORES.map(({ key, label }) => <Field key={key} label={label} placeholder="0-100" accessibilityLabel={label} keyboardType="numeric" value={values[key]} onChangeText={set(key)} />)}
      </Card>
      <ExtraScores values={values} setValues={setValues} />
      <SectionTitle>Notes</SectionTitle>
      <Card>
        <Field label="Guidance for the teacher *" accessibilityLabel="Guidance for the teacher" multiline maxLength={2000} value={values.recommendation} onChangeText={set('recommendation')} placeholder="Focus areas and effort this student needs" />
        <Field label="Strengths" multiline maxLength={2000} value={values.strengths} onChangeText={set('strengths')} />
        <Field label="Areas to improve" multiline maxLength={2000} value={values.improvementAreas} onChangeText={set('improvementAreas')} />
        <Field label="Suggested hours per week" keyboardType="numeric" value={values.hoursPerWeek} onChangeText={set('hoursPerWeek')} />
        <Field label="Your notes" multiline maxLength={2000} value={values.testerNotes} onChangeText={set('testerNotes')} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Save draft" variant="outline" style={{ flex: 1 }} loading={save.isPending} onPress={() => send(false)} />
        <Button label="Submit result" style={{ flex: 1 }} disabled={save.isPending} onPress={() => send(true)} />
      </View>
    </>
  );
}

function ResultView({ test }: { test: EntryTest }) {
  const r = test.report;
  if (!r)
    return <Card><Text style={{ color: COLORS.muted }}>No result recorded.</Text></Card>;
  const scores = [
    ...MAIN_SCORES.map(m => ({ label: m.label, score: r[m.key], level: r[m.level] })),
    ...r.extraScores.map(x => ({ label: x.label, score: x.score, level: x.level })),
  ];
  return (
    <>
      <SectionTitle>Submitted result</SectionTitle>
      <Card>
        {scores.map(x => <InfoRow key={x.label} label={x.label} value={x.score === null ? null : `${x.score}/100${x.level ? ` · ${prettify(x.level)}` : ''}`} />)}
        <InfoRow label="Suggested effort" value={r.hoursPerWeek != null ? `${r.hoursPerWeek} hours / week` : null} />
        <InfoRow label="Guidance" value={r.recommendation} />
        <InfoRow label="Strengths" value={r.strengths} />
        <InfoRow label="Areas to improve" value={r.improvementAreas} />
        <InfoRow label="Your notes" value={r.testerNotes} />
      </Card>
    </>
  );
}

/** Record or read the result of one entry test. */
export function EntryTestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const q = useMyTest(Number(id));
  const test = q.data;

  return (
    <Screen title={test?.student?.name ?? 'Entry test'} subtitle={test?.student?.studentClass} onBack={() => router.back()} refreshing={q.isRefetching} onRefresh={() => q.refetch()} bottomInset={insets.bottom + 30}>
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={!test}>
        {test?.mode === 'digital' && (
          <OnlineTestCard info={test.onlineTest} paper={test.questionPaper} linkPath={`/api/teachers/me/tests/${test.id}/online-link`} canSend={test.canEnterResult} onSent={() => void q.refetch()} />
        )}
        {test && (test.canEnterResult ? <ResultForm key={test.id} test={test} /> : <ResultView test={test} />)}
      </QueryState>
    </Screen>
  );
}
