import type { EntryTestReport } from './api';

export const MAIN_SCORES = [
  { key: 'iqScore', level: 'iqLevel', label: 'Mental ability (IQ)' },
  { key: 'creativityScore', level: 'creativityLevel', label: 'Creativity' },
  { key: 'academicScore', level: 'academicLevel', label: 'Academic level' },
] as const;

export const MAX_EXTRA_SCORES = 10;

export type ResultValues = {
  iqScore: string;
  creativityScore: string;
  academicScore: string;
  extra: { id: number; label: string; score: string }[];
  recommendation: string;
  strengths: string;
  improvementAreas: string;
  hoursPerWeek: string;
  testerNotes: string;
};

const asText = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));

export function initialValues(report: EntryTestReport | null): ResultValues {
  return {
    iqScore: asText(report?.iqScore),
    creativityScore: asText(report?.creativityScore),
    academicScore: asText(report?.academicScore),
    extra: (report?.extraScores ?? []).map((x, i) => ({ id: i, label: x.label, score: String(x.score) })),
    recommendation: report?.recommendation ?? '',
    strengths: report?.strengths ?? '',
    improvementAreas: report?.improvementAreas ?? '',
    hoursPerWeek: asText(report?.hoursPerWeek),
    testerNotes: report?.testerNotes ?? '',
  };
}

function within(text: string, max: number) {
  const n = Number(text);
  return text.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= max;
}

/** The request body for the API, or the first problem to show the teacher. */
export function toReport(v: ResultValues, submit: boolean): { error: string } | { report: Record<string, unknown> } {
  for (const { key, label } of MAIN_SCORES) {
    if (v[key] === '' ? submit : !within(v[key], 100))
      return { error: `${label}: enter a number from 0 to 100.` };
  }
  const extra = v.extra.filter(x => x.label.trim() || x.score.trim());
  if (extra.some(x => !x.label.trim() || !within(x.score, 100)))
    return { error: 'Give every other score a name and a number from 0 to 100.' };
  if (v.hoursPerWeek !== '' && !within(v.hoursPerWeek, 40))
    return { error: 'Hours per week must be from 0 to 40.' };
  if (submit && !v.recommendation.trim())
    return { error: 'Add guidance for the teacher.' };

  const report: Record<string, unknown> = {
    extraScores: extra.map(x => ({ label: x.label.trim(), score: Number(x.score) })),
    recommendation: v.recommendation,
    strengths: v.strengths,
    improvementAreas: v.improvementAreas,
    testerNotes: v.testerNotes,
    hoursPerWeek: v.hoursPerWeek === '' ? null : Number(v.hoursPerWeek),
  };
  for (const { key } of MAIN_SCORES) {
    if (v[key] !== '')
      report[key] = Number(v[key]);
  }
  return { report };
}
