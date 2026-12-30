import type { DailySessionItem, ScheduleRequestItem, TimetableDayItem } from './api';
import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Close } from '@/components/ui/icons';

type DayStatusKind = 'done' | 'live' | 'leave' | 'moved' | 'resched' | 'extra' | 'normal';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthLabel(year: number, month: number): string {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function buildMonthGrid(year: number, month: number): (string | null)[] {
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < firstDow; i++)
    cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push(`${year}-${mm}-${dd}`);
  }
  while (cells.length % 7 !== 0)
    cells.push(null);
  return cells;
}

function getDayStatus(params: {
  dateKey: string;
  todayKey: string;
  sessions: DailySessionItem[];
  scheduleRequests: ScheduleRequestItem[];
}): { kind: DayStatusKind; session?: DailySessionItem; request?: ScheduleRequestItem } {
  const { dateKey, todayKey, sessions, scheduleRequests } = params;
  const activeReqs = scheduleRequests.filter(r => r.status !== 'rejected');
  const completed = sessions.find(s => s.sessionDate === dateKey && s.status === 'completed');
  if (completed)
    return { kind: 'done', session: completed };
  // Only mark 'live' if it's actually today — never label past unclosed sessions as Live!
  const live = dateKey === todayKey
    ? sessions.find(s => s.sessionDate === dateKey && (s.status === 'in_progress' || s.status === 'late'))
    : undefined;
  if (live)
    return { kind: 'live', session: live };
  const leave = activeReqs.find(r => r.requestType === 'leave' && r.requestedDate === dateKey);
  if (leave)
    return { kind: 'leave', request: leave };
  const moved = activeReqs.find(r => r.requestType === 'reschedule' && r.originalDate === dateKey);
  if (moved)
    return { kind: 'moved', request: moved };
  const resched = activeReqs.find(r => r.requestType === 'reschedule' && r.requestedDate === dateKey);
  if (resched)
    return { kind: 'resched', request: resched };
  const extra = activeReqs.find(r => r.requestType === 'extra_class' && r.requestedDate === dateKey);
  if (extra)
    return { kind: 'extra', request: extra };
  return { kind: 'normal' };
}

function cellColors(kind: DayStatusKind) {
  switch (kind) {
    case 'done': return { bg: '#DCFCE7', border: '#4ADE80', text: '#15803D', tag: 'Done' };
    case 'live': return { bg: '#CCFBF1', border: '#0D9488', text: '#0F766E', tag: 'Live' };
    case 'leave': return { bg: '#FEE2E2', border: '#DC2626', text: '#B91C1C', tag: 'Leave' };
    case 'moved': return { bg: '#FEF3C7', border: '#F59E0B', text: '#B45309', tag: 'Moved' };
    case 'resched': return { bg: '#E0E7FF', border: '#6366F1', text: '#3730A3', tag: 'Resch' };
    case 'extra': return { bg: '#E0E7FF', border: '#6366F1', text: '#3730A3', tag: 'Ext+' };
    default: return { bg: '#F8FAFC', border: '#E2E8F0', text: '#334155', tag: '' };
  }
}

function CalendarMonthGrid({
  cells,
  year,
  month,
  todayKey,
  sessions,
  scheduleRequests,
  onTapCell,
}: {
  cells: (string | null)[];
  year: number;
  month: number;
  todayKey: string;
  sessions: DailySessionItem[];
  scheduleRequests: ScheduleRequestItem[];
  onTapCell: (dateKey: string) => void;
}) {
  return (
    <>
      <View style={styles.weekRow}>
        {WEEKDAYS.map(w => (
          <Text key={w} style={styles.weekLbl}>{w}</Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((dateKey, idx) => {
          if (!dateKey)
            return <View key={`empty-${year}-${month}-${idx % 7}-${Math.floor(idx / 7)}`} style={styles.cellEmpty} />;
          const info = getDayStatus({ dateKey, todayKey, sessions, scheduleRequests });
          const c = cellColors(info.kind);
          const dow = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
          const isRegularDay = dow >= 1 && dow <= 5;
          const isSplitExtended = isRegularDay && (info.kind === 'resched' || info.kind === 'extra');
          const isToday = dateKey === todayKey;
          return (
            <Pressable
              key={dateKey}
              style={({ pressed }) => [
                styles.cell,
                {
                  backgroundColor: isSplitExtended ? '#F8FAFC' : c.bg,
                  borderColor: isToday ? '#0D9488' : c.border,
                  borderWidth: isToday ? 2 : 1,
                },
                pressed && { opacity: 0.75 },
              ]}
              onPress={() => onTapCell(dateKey)}
            >
              {isSplitExtended ? <View style={styles.splitBand} pointerEvents="none" /> : null}
              <Text style={[styles.cellNum, { color: c.text }]}>{Number(dateKey.slice(8))}</Text>
              {c.tag
                ? <Text style={[styles.cellTag, { color: c.text }]} numberOfLines={1}>{isSplitExtended ? 'Ext+' : c.tag}</Text>
                : null}
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

export function MonthlyScheduleCalendarModal({
  visible,
  todayKey,
  defaultSlot,
  sessions,
  scheduleRequests,
  onPickDay,
  onClose,
}: {
  visible: boolean;
  todayKey: string;
  defaultSlot?: string | null;
  sessions: DailySessionItem[];
  scheduleRequests: ScheduleRequestItem[];
  onPickDay: (day: TimetableDayItem) => void;
  onClose: () => void;
}) {
  const initYear = Number(todayKey.slice(0, 4)) || new Date().getFullYear();
  const initMonth = (Number(todayKey.slice(5, 7)) || (new Date().getMonth() + 1)) - 1;
  const [cursor, setCursor] = React.useState({ year: initYear, month: initMonth });

  const cells = React.useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor.year, cursor.month]);
  const monthPrefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`;

  const summary = React.useMemo(() => {
    let done = 0;
    let leave = 0;
    let moved = 0;
    let resched = 0;
    for (const c of cells) {
      if (!c || !c.startsWith(monthPrefix))
        continue;
      const st = getDayStatus({ dateKey: c, todayKey, sessions, scheduleRequests }).kind;
      if (st === 'done')
        done++;
      else if (st === 'leave')
        leave++;
      else if (st === 'moved')
        moved++;
      else if (st === 'resched' || st === 'extra')
        resched++;
    }
    return { done, leave, moved, resched };
  }, [cells, monthPrefix, sessions, scheduleRequests]);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  const handleTapCell = (dateKey: string) => {
    const dow = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
    onClose();
    onPickDay({
      dateKey,
      dayLabel: WEEKDAYS[dow],
      isClassDay: dow >= 1 && dow <= 5,
      slot: defaultSlot || 'Flexible',
      isToday: dateKey === todayKey,
      reminderMinutesBefore: 10,
      status: 'scheduled',
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.title}>Monthly Schedule</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Close color="#64748B" size={18} />
            </Pressable>
          </View>
          <View style={styles.monthBar}>
            <Pressable style={styles.navBtn} onPress={() => shiftMonth(-1)}>
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Text style={styles.monthTitle}>{monthLabel(cursor.year, cursor.month)}</Text>
            <Pressable style={styles.navBtn} onPress={() => shiftMonth(1)}>
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>
          <View style={styles.kpiRow}>
            <View style={[styles.kpiChip, { backgroundColor: '#DCFCE7' }]}><Text style={[styles.kpiText, { color: '#15803D' }]}>{`Done: ${summary.done}`}</Text></View>
            <View style={[styles.kpiChip, { backgroundColor: '#FEE2E2' }]}><Text style={[styles.kpiText, { color: '#B91C1C' }]}>{`Leave: ${summary.leave}`}</Text></View>
            <View style={[styles.kpiChip, { backgroundColor: '#FEF3C7' }]}><Text style={[styles.kpiText, { color: '#B45309' }]}>{`Moved: ${summary.moved}`}</Text></View>
            <View style={[styles.kpiChip, { backgroundColor: '#E0E7FF' }]}><Text style={[styles.kpiText, { color: '#3730A3' }]}>{`Resched: ${summary.resched}`}</Text></View>
          </View>
          <CalendarMonthGrid
            cells={cells}
            year={cursor.year}
            month={cursor.month}
            todayKey={todayKey}
            sessions={sessions}
            scheduleRequests={scheduleRequests}
            onTapCell={handleTapCell}
          />
          <Text style={styles.hint}>Tap any date to view details, reschedule, mark leave, or add an extra class.</Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 26,
    gap: 11,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 20, fontWeight: '700', color: '#0F172A', lineHeight: 22 },
  monthTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kpiChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  kpiText: { fontSize: 10.5, fontWeight: '800' },
  weekRow: { flexDirection: 'row' },
  weekLbl: { flex: 1, textAlign: 'center', fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cellEmpty: { width: '13.2%', aspectRatio: 0.92 },
  cell: {
    width: '13.2%',
    aspectRatio: 0.92,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  splitBand: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%', backgroundColor: '#E0E7FF' },
  cellNum: { fontSize: 12.5, fontWeight: '800' },
  cellTag: { fontSize: 8, fontWeight: '700' },
  hint: { fontSize: 11, color: '#64748B', textAlign: 'center', marginTop: 2 },
});
