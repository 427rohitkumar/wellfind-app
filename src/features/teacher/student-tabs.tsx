import type { Session, StudentDetail, Work } from './teaching-api';
import * as React from 'react';
import { Alert, Modal, Pressable, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Badge, Button, Card, Chips, COLORS, Field, formatDate, QueryState, SectionTitle } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import {
  DAYS,
  fmtTime,
  useDeleteSession,
  useDeleteWork,
  useSaveSession,
  useSaveTimetable,
  useSaveWork,
  useSessions,
  useWork,
} from './teaching-api';

const today = () => new Date().toISOString().slice(0, 10);
const SESSION_TONE = { scheduled: 'info', taught: 'ok', missed: 'danger', cancelled: 'muted' } as const;
const WORK_TONE = { assigned: 'warn', submitted: 'info', graded: 'ok', missed: 'danger' } as const;
const SESSION_STATUS = [
  { label: 'Scheduled', value: 'scheduled' },
  { label: 'Taught', value: 'taught' },
  { label: 'Missed', value: 'missed' },
  { label: 'Cancelled', value: 'cancelled' },
];
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TEST_PERIODS = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Other', value: 'other' },
];
const TEST_TYPE = { weekly: 'Weekly test', monthly: 'Monthly test', other: 'Class test' } as const;
const workType = (w: Work) => (w.kind === 'test' ? TEST_TYPE[w.period ?? 'other'] : 'Assignment');
const fail = (e: unknown) => showMessage({ message: getErrorMessage(e), type: 'danger' });

/** Bottom-sheet shell used by every editor on this screen. */
function Sheet({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 30, maxHeight: '88%' }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: COLORS.text }}>{title}</Text>
          {subtitle ? <Text style={{ color: COLORS.muted, fontSize: 12, marginBottom: 10 }}>{subtitle}</Text> : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------- Timetable -------------------------------- */

export function TimetableTab({ id, detail }: { id: number; detail: StudentDetail }) {
  const [slots, setSlots] = React.useState(() => detail.timetable.map(s => ({ ...s })));
  const save = useSaveTimetable();
  const readOnly = !detail.canRecord;
  const patch = (i: number, k: string, v: string) => setSlots(cur => cur.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const hours = slots.reduce((n, s) => {
    const [h1, m1] = s.startTime.split(':').map(Number);
    const [h2, m2] = s.endTime.split(':').map(Number);
    return n + Math.max(0, h2 * 60 + m2 - (h1 * 60 + m1));
  }, 0) / 60;

  return (
    <>
      <SectionTitle>Weekly timetable</SectionTitle>
      <Card>
        <Text style={{ color: COLORS.muted, fontSize: 12, marginBottom: 8 }}>{`${slots.length} class${slots.length === 1 ? '' : 'es'} a week · ${hours.toFixed(1)} hours`}</Text>
        {DAYS.map(([k, name]) => {
          const day = slots.filter(s => s.day === k).sort((a, b) => a.startTime.localeCompare(b.startTime));
          return (
            <View key={k} style={{ flexDirection: 'row', paddingVertical: 4 }}>
              <Text style={{ width: 90, fontWeight: '700', color: COLORS.text }}>{name}</Text>
              <Text style={{ flex: 1, color: day.length ? COLORS.text : COLORS.muted }}>
                {day.length ? day.map(s => `${fmtTime(s.startTime)} – ${fmtTime(s.endTime)}`).join(',  ') : 'Off'}
              </Text>
            </View>
          );
        })}
      </Card>

      {readOnly
        ? <Text style={{ color: COLORS.muted, fontSize: 12 }}>The timetable can be changed once you accept the student and while the teaching is ongoing.</Text>
        : (
            <>
              <SectionTitle>Edit slots</SectionTitle>
              {slots.map((s, i) => (
                <Card key={`${s.day}-${i}`}>
                  <Chips options={DAYS.map(([k, l]) => ({ label: l.slice(0, 3), value: k }))} value={s.day} onChange={v => patch(i, 'day', v)} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}><Field label="Start (HH:MM)" value={s.startTime} onChangeText={v => patch(i, 'startTime', v)} placeholder="17:00" /></View>
                    <View style={{ flex: 1 }}><Field label="End (HH:MM)" value={s.endTime} onChangeText={v => patch(i, 'endTime', v)} placeholder="18:00" /></View>
                  </View>
                  <Button label="Remove slot" variant="dangerOutline" onPress={() => setSlots(cur => cur.filter((_, j) => j !== i))} />
                </Card>
              ))}
              <Button label="+ Add slot" variant="outline" onPress={() => setSlots(cur => [...cur, { day: 'mon', startTime: '17:00', endTime: '18:00' }])} style={{ marginBottom: 10 }} />
              <Button
                label="Save timetable"
                loading={save.isPending}
                onPress={() => save.mutate({ id, slots }, { onSuccess: () => showMessage({ message: 'Timetable saved', type: 'success' }), onError: fail })}
              />
            </>
          )}
    </>
  );
}

/* -------------------------------- Calendar -------------------------------- */

function monthLabel(m: string) {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
function shift(m: string, by: number) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function CalendarTab({ id, detail }: { id: number; detail: StudentDetail }) {
  const [month, setMonth] = React.useState(today().slice(0, 7));
  const [day, setDay] = React.useState<string | null>(null);
  const q = useSessions(id, month);
  const sessions = q.data?.sessions ?? [];
  const planned = (q.data?.planned ?? []) as { day: string; startTime: string; endTime: string }[];

  const cells = React.useMemo(() => {
    const [y, mo] = month.split('-').map(Number);
    const lead = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
    const dim = new Date(y, mo, 0).getDate();
    return [...Array.from({ length: lead }, () => null), ...Array.from({ length: dim }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)] as (string | null)[];
  }, [month]);

  const counts = (['taught', 'missed', 'scheduled', 'cancelled'] as const).map(k => [k, sessions.filter(s => s.status === k).length] as const);

  return (
    <>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button label="‹" variant="outline" onPress={() => setMonth(shift(month, -1))} style={{ width: 52 }} />
          <Text style={{ fontWeight: '800', color: COLORS.text, fontSize: 15 }}>{monthLabel(month)}</Text>
          <Button label="›" variant="outline" onPress={() => setMonth(shift(month, 1))} style={{ width: 52 }} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 }}>
          {counts.map(([k, n]) => <Badge key={k} label={`${label(k)} ${n}`} tone={SESSION_TONE[k]} />)}
          <Badge label={`${planned.length} planned`} tone="muted" />
        </View>
        <View style={{ flexDirection: 'row' }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: COLORS.muted }}>{d}</Text>)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', opacity: q.isFetching ? 0.6 : 1 }}>
          {cells.map((d, i) => {
            if (!d)
              return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 46 }} />;
            const mine = sessions.filter(s => s.day === d);
            const plan = planned.filter(p => p.day === d);
            const isToday = d === today();
            return (
              <Pressable
                key={d}
                disabled={!detail.canRecord}
                onPress={() => setDay(d)}
                style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? COLORS.navy : 'transparent' }}>
                  <Text style={{ color: isToday ? '#fff' : COLORS.text, fontWeight: '600' }}>{Number(d.slice(8))}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 2, position: 'absolute', bottom: 1 }}>
                  {mine.slice(0, 3).map(s => <View key={s.id} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: s.status === 'taught' ? '#16A34A' : s.status === 'missed' ? '#DC2626' : s.status === 'cancelled' ? '#94A3B8' : '#0284C7' }} />)}
                  {plan.length > 0 && mine.length === 0 ? <View style={{ width: 5, height: 5, borderRadius: 3, borderWidth: 1, borderColor: '#0284C7' }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        {!detail.canRecord ? <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 8 }}>Classes can be recorded once you accept the student.</Text> : <Text style={{ color: COLORS.muted, fontSize: 11, marginTop: 8 }}>Tap a day to add or edit a class.</Text>}
      </Card>

      <SectionTitle>Classes this month</SectionTitle>
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={sessions.length === 0} emptyTitle="No classes recorded" emptyMessage="Planned classes from your timetable show as hollow dots.">
        {sessions.map(s => (
          <Card key={s.id} onPress={detail.canRecord ? () => setDay(s.day) : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontWeight: '700', color: COLORS.text }}>{`${formatDate(s.day)} · ${fmtTime(s.startTime)}`}</Text>
              <Badge label={label(s.status)} tone={SESSION_TONE[s.status]} />
            </View>
            {s.topic ? <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 3 }}>{s.topic}</Text> : null}
          </Card>
        ))}
      </QueryState>

      {day ? <SessionSheet id={id} day={day} sessions={sessions} planned={planned} onClose={() => setDay(null)} /> : null}
    </>
  );
}

function SessionSheet({ id, day, sessions, planned, onClose }: { id: number; day: string; sessions: Session[]; planned: { day: string; startTime: string; endTime: string }[]; onClose: () => void }) {
  const existing = sessions.find(s => s.day === day);
  const plan = planned.find(p => p.day === day);
  const save = useSaveSession();
  const del = useDeleteSession();
  const past = day <= today();
  const [f, setF] = React.useState({
    startTime: existing?.startTime ?? plan?.startTime ?? '17:00',
    endTime: existing?.endTime ?? plan?.endTime ?? '18:00',
    status: existing?.status ?? (past ? 'taught' : 'scheduled'),
    topic: existing?.topic ?? '',
    notes: existing?.notes ?? '',
  });

  const submit = () =>
    save.mutate(
      { id, sid: existing?.id, body: { day, ...f } },
      { onSuccess: () => {
        showMessage({ message: 'Class saved', type: 'success' });
        onClose();
      }, onError: fail },
    );
  const remove = () =>
    Alert.alert('Delete class', 'Delete this class?', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => del.mutate({ id, sid: existing!.id }, { onSuccess: onClose, onError: fail }) },
    ]);

  return (
    <Sheet title={existing ? 'Edit class' : 'Add class'} subtitle={new Date(day).toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })} onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Start (HH:MM)" value={f.startTime} onChangeText={v => setF(x => ({ ...x, startTime: v }))} /></View>
        <View style={{ flex: 1 }}><Field label="End (HH:MM)" value={f.endTime} onChangeText={v => setF(x => ({ ...x, endTime: v }))} /></View>
      </View>
      <Chips options={SESSION_STATUS} value={f.status} onChange={v => setF(x => ({ ...x, status: v as Session['status'] }))} />
      <Field label="Topic covered" value={f.topic} onChangeText={v => setF(x => ({ ...x, topic: v }))} placeholder="e.g. Fractions: addition" />
      <Field label="Notes" multiline value={f.notes} onChangeText={v => setF(x => ({ ...x, notes: v }))} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {existing ? <Button label="Delete" variant="dangerOutline" onPress={remove} style={{ flex: 1 }} /> : null}
        <Button label="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Save" loading={save.isPending} onPress={submit} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

/* ------------------------------ Assignments -------------------------------- */

export function WorkTab({ id, detail }: { id: number; detail: StudentDetail }) {
  const q = useWork(id);
  const save = useSaveWork();
  const del = useDeleteWork();
  const [modal, setModal] = React.useState<{ type: 'new' } | { type: 'grade'; item: Work } | null>(null);
  const docs = q.data?.docs ?? [];

  const quick = (w: Work, body: Record<string, unknown>, ok: string) =>
    save.mutate({ id, wid: w.id, body }, { onSuccess: () => showMessage({ message: ok, type: 'success' }), onError: fail });
  const remove = (w: Work) =>
    Alert.alert('Delete', `Delete "${w.title}"?`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => del.mutate({ id, wid: w.id }, { onError: fail }) },
    ]);

  return (
    <>
      {detail.canRecord ? <Button label="+ Give work" onPress={() => setModal({ type: 'new' })} style={{ marginBottom: 12 }} /> : null}
      <QueryState isLoading={q.isLoading} error={q.isError ? getErrorMessage(q.error) : null} onRetry={() => q.refetch()} isEmpty={docs.length === 0} emptyTitle="No assignments or tests yet" emptyMessage="Give your first one with Give work.">
        {docs.map(w => (
          <Card key={w.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontWeight: '700', color: COLORS.text, flex: 1 }}>{w.title}</Text>
              <Badge label={label(w.status)} tone={WORK_TONE[w.status]} />
            </View>
            <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 3 }}>{`${workType(w)}${w.dueDate ? ` · ${w.kind === 'test' ? 'on' : 'due'} ${formatDate(w.dueDate)}` : ''}`}</Text>
            {w.description ? <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>{w.description}</Text> : null}
            {w.marks != null ? <Text style={{ fontWeight: '800', color: COLORS.text, marginTop: 4 }}>{`${w.marks}${w.maxMarks ? ` / ${w.maxMarks}` : ''} marks`}</Text> : null}
            {w.feedback ? <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>{`Feedback: ${w.feedback}`}</Text> : null}
            {detail.canRecord
              ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    {w.status === 'assigned' ? <Button label="Submitted" variant="outline" style={{ flex: 1 }} onPress={() => quick(w, { status: 'submitted' }, 'Marked as submitted')} /> : null}
                    <Button label={w.status === 'graded' ? 'Edit marks' : 'Grade'} style={{ flex: 1 }} onPress={() => setModal({ type: 'grade', item: w })} />
                    <Button label="Delete" variant="dangerOutline" style={{ flex: 1 }} onPress={() => remove(w)} />
                  </View>
                )
              : null}
          </Card>
        ))}
      </QueryState>
      {modal?.type === 'new' ? <NewWorkSheet id={id} onClose={() => setModal(null)} /> : null}
      {modal?.type === 'grade' ? <GradeSheet id={id} item={modal.item} onClose={() => setModal(null)} /> : null}
    </>
  );
}

function NewWorkSheet({ id, onClose }: { id: number; onClose: () => void }) {
  const save = useSaveWork();
  const [f, setF] = React.useState({ kind: 'assignment', period: 'weekly', title: '', description: '', dueDate: '', maxMarks: '' });
  const isTest = f.kind === 'test';
  const submit = () => {
    if (!f.title.trim()) {
      showMessage({ message: 'Enter a title.', type: 'warning' });
      return;
    }
    save.mutate(
      { id, body: { kind: f.kind, ...(isTest ? { period: f.period } : {}), title: f.title, description: f.description, ...(f.dueDate ? { dueDate: f.dueDate } : {}), ...(f.maxMarks ? { maxMarks: Number(f.maxMarks) } : {}) } },
      { onSuccess: () => {
        showMessage({ message: 'Added', type: 'success' });
        onClose();
      }, onError: fail },
    );
  };
  return (
    <Sheet title="Give work" subtitle="An assignment or a class test for this student." onClose={onClose}>
      <Chips options={[{ label: 'Assignment', value: 'assignment' }, { label: 'Class test', value: 'test' }]} value={f.kind} onChange={v => setF(x => ({ ...x, kind: v }))} />
      {isTest ? <Chips options={TEST_PERIODS} value={f.period} onChange={v => setF(x => ({ ...x, period: v }))} /> : null}
      <Field label="Title" value={f.title} onChangeText={v => setF(x => ({ ...x, title: v }))} placeholder="e.g. Chapter 3 exercise" />
      <Field label={isTest ? 'Chapters / topics (optional)' : 'Details (optional)'} multiline value={f.description} onChangeText={v => setF(x => ({ ...x, description: v }))} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label={isTest ? 'Test date (YYYY-MM-DD)' : 'Due date (YYYY-MM-DD)'} value={f.dueDate} onChangeText={v => setF(x => ({ ...x, dueDate: v }))} /></View>
        <View style={{ flex: 1 }}><Field label="Maximum marks" keyboardType="numeric" value={f.maxMarks} onChangeText={v => setF(x => ({ ...x, maxMarks: v }))} /></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Add" loading={save.isPending} onPress={submit} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

function GradeSheet({ id, item, onClose }: { id: number; item: Work; onClose: () => void }) {
  const save = useSaveWork();
  const [marks, setMarks] = React.useState(item.marks == null ? '' : String(item.marks));
  const [max, setMax] = React.useState(item.maxMarks == null ? '' : String(item.maxMarks));
  const [feedback, setFeedback] = React.useState(item.feedback ?? '');
  const submit = () => {
    if (marks === '' || Number.isNaN(Number(marks))) {
      showMessage({ message: 'Enter the marks obtained.', type: 'warning' });
      return;
    }
    save.mutate(
      { id, wid: item.id, body: { status: 'graded', marks: Number(marks), ...(max !== '' ? { maxMarks: Number(max) } : {}), feedback } },
      { onSuccess: () => {
        showMessage({ message: 'Marks saved', type: 'success' });
        onClose();
      }, onError: fail },
    );
  };
  return (
    <Sheet title="Grade" subtitle={item.title} onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Field label="Marks obtained" keyboardType="numeric" value={marks} onChangeText={setMarks} /></View>
        <View style={{ flex: 1 }}><Field label="Out of" keyboardType="numeric" value={max} onChangeText={setMax} /></View>
      </View>
      <Field label="Feedback" multiline value={feedback} onChangeText={setFeedback} placeholder="What went well, what to improve" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Save marks" loading={save.isPending} onPress={submit} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}
