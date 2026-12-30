import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronRight, Close } from '@/components/ui/icons';

const WEEKDAYS = [
  { id: 'sun', label: 'S' },
  { id: 'mon', label: 'M' },
  { id: 'tue', label: 'T' },
  { id: 'wed', label: 'W' },
  { id: 'thu', label: 'T' },
  { id: 'fri', label: 'F' },
  { id: 'sat', label: 'S' },
];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toIsoKey(year: number, monthIdx: number, day: number) {
  return `${year}-${pad2(monthIdx + 1)}-${pad2(day)}`;
}

function todayKey() {
  const now = new Date();
  return toIsoKey(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseYearMonth(iso?: string | null): { year: number; monthIdx: number } {
  if (iso && /^\d{4}-\d{2}-\d{2}/.test(iso)) {
    const [y, m] = iso.slice(0, 10).split('-').map(Number);
    if (y && m >= 1 && m <= 12)
      return { year: y, monthIdx: m - 1 };
  }
  const now = new Date();
  return { year: now.getFullYear(), monthIdx: now.getMonth() };
}

function buildMonthCells(year: number, monthIdx: number): (number | null)[] {
  const firstDow = new Date(year, monthIdx, 1).getDay();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: firstDow }, () => null);
  for (let d = 1; d <= daysInMonth; d++)
    cells.push(d);
  while (cells.length % 7 !== 0)
    cells.push(null);
  return cells;
}

function CalendarHeader({
  title,
  monthLabel,
  onPrev,
  onNext,
  onClose,
}: {
  title: string;
  monthLabel: string;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <View style={styles.headRow}>
        <Text style={styles.title}>{title}</Text>
        <Pressable onPress={onClose} hitSlop={8}>
          <Close color="#64748B" size={18} />
        </Pressable>
      </View>
      <View style={styles.monthRow}>
        <Pressable style={styles.navBtn} onPress={onPrev} hitSlop={8}>
          <View style={{ transform: [{ rotate: '180deg' }] }}>
            <ChevronRight size={16} color="#334155" />
          </View>
        </Pressable>
        <Text style={styles.monthLabel}>{monthLabel}</Text>
        <Pressable style={styles.navBtn} onPress={onNext} hitSlop={8}>
          <ChevronRight size={16} color="#334155" />
        </Pressable>
      </View>
    </>
  );
}

function CalendarGrid({
  year,
  monthIdx,
  selectedSet,
  accentColor,
  busy,
  onDayPress,
}: {
  year: number;
  monthIdx: number;
  selectedSet: Set<string>;
  accentColor: string;
  busy: boolean;
  onDayPress: (day: number) => void;
}) {
  const cells = React.useMemo(() => buildMonthCells(year, monthIdx), [year, monthIdx]);
  const today = todayKey();
  return (
    <>
      <View style={styles.weekRow}>
        {WEEKDAYS.map(w => (
          <Text key={w.id} style={styles.weekText}>{w.label}</Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((day, slot) => {
          if (!day)
            return <View key={`pad-${year}-${monthIdx}-${slot}`} style={styles.cell} />;
          const key = toIsoKey(year, monthIdx, day);
          const isSelected = selectedSet.has(key);
          const isToday = key === today;
          return (
            <Pressable key={key} disabled={busy} onPress={() => onDayPress(day)} style={styles.cell}>
              <View style={[styles.dayPill, isToday && !isSelected && styles.todayRing, isSelected && { backgroundColor: accentColor }]}>
                <Text style={[styles.dayText, isSelected && styles.dayTextSelected]}>{day}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function CalendarBody({
  mode,
  title,
  selectedDates,
  targetCount,
  accentColor,
  busy,
  onSaveMulti,
  onSelectSingle,
  onClose,
}: {
  mode: 'multi' | 'single';
  title: string;
  selectedDates: string[];
  targetCount?: number;
  accentColor: string;
  busy: boolean;
  onSaveMulti?: (dates: string[]) => void;
  onSelectSingle?: (dateKey: string) => void;
  onClose: () => void;
}) {
  const initial = parseYearMonth(selectedDates[selectedDates.length - 1]);
  const [year, setYear] = React.useState(initial.year);
  const [monthIdx, setMonthIdx] = React.useState(initial.monthIdx);
  const [draftMulti, setDraftMulti] = React.useState<string[]>(() => [...selectedDates].sort());
  const [draftSingle, setDraftSingle] = React.useState<string>(() => selectedDates[0] || todayKey());
  const selectedSet = React.useMemo(
    () => new Set(mode === 'single' ? [draftSingle] : draftMulti),
    [mode, draftSingle, draftMulti],
  );

  const shiftMonth = (delta: number) => {
    const next = monthIdx + delta;
    if (next < 0) {
      setYear(y => y - 1);
      setMonthIdx(11);
    }
    else if (next > 11) {
      setYear(y => y + 1);
      setMonthIdx(0);
    }
    else {
      setMonthIdx(next);
    }
  };

  const handleDayPress = (day: number) => {
    const key = toIsoKey(year, monthIdx, day);
    if (mode === 'single') {
      setDraftSingle(key);
      return;
    }
    setDraftMulti((prev) => {
      if (prev.includes(key))
        return prev.filter(d => d !== key);
      return [...prev, key].sort();
    });
  };

  const selectContinuous = (startKey: string, count: number) => {
    const [sy, sm, sd] = startKey.split('-').map(Number);
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      const dt = new Date(sy, sm - 1, sd + i);
      out.push(toIsoKey(dt.getFullYear(), dt.getMonth(), dt.getDate()));
    }
    setDraftMulti(out);
  };

  return (
    <Pressable style={styles.sheet} onPress={() => {}}>
      <CalendarHeader title={title} monthLabel={`${MONTH_NAMES[monthIdx]} ${year}`} onPrev={() => shiftMonth(-1)} onNext={() => shiftMonth(1)} onClose={onClose} />
      {mode === 'multi'
        ? (
            <View style={styles.helperRow}>
              <Pressable style={styles.helperChip} onPress={() => selectContinuous(draftMulti[0] || todayKey(), targetCount || 2)}>
                <Text style={styles.helperChipText}>{`Auto ${targetCount || 2} consecutive`}</Text>
              </Pressable>
              {draftMulti.length > 0
                ? (
                    <Pressable style={styles.helperChip} onPress={() => setDraftMulti([])}>
                      <Text style={styles.helperChipText}>Clear</Text>
                    </Pressable>
                  )
                : null}
            </View>
          )
        : null}
      <CalendarGrid year={year} monthIdx={monthIdx} selectedSet={selectedSet} accentColor={accentColor} busy={busy} onDayPress={handleDayPress} />
      <View style={styles.footer}>
        <Text style={styles.footerMeta}>
          {mode === 'multi'
            ? `${draftMulti.length}${targetCount ? `/${targetCount}` : ''} day${draftMulti.length === 1 ? '' : 's'} selected`
            : `Cycle starts: ${draftSingle}`}
        </Text>
        <Pressable
          style={[styles.doneBtn, { backgroundColor: accentColor }, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={() => (mode === 'multi' ? onSaveMulti?.(draftMulti) : onSelectSingle?.(draftSingle))}
        >
          <Text style={styles.doneText}>{busy ? 'Saving...' : (mode === 'multi' ? 'Save Dates' : 'Save Date')}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

export function CalendarPickerModal({
  visible,
  mode,
  title,
  selectedDates,
  targetCount,
  accentColor = '#0F766E',
  busy = false,
  onSaveMulti,
  onSelectSingle,
  onClose,
}: {
  visible: boolean;
  mode: 'multi' | 'single';
  title: string;
  selectedDates: string[];
  targetCount?: number;
  accentColor?: string;
  busy?: boolean;
  onSaveMulti?: (dates: string[]) => void;
  onSelectSingle?: (dateKey: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {visible
          ? (
              <CalendarBody
                mode={mode}
                title={title}
                selectedDates={selectedDates}
                targetCount={targetCount}
                accentColor={accentColor}
                busy={busy}
                onSaveMulti={onSaveMulti}
                onSelectSingle={onSelectSingle}
                onClose={onClose}
              />
            )
          : null}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.42)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  sheet: { width: '100%', maxWidth: 340, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 10 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  navBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  monthLabel: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  helperRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  helperChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4' },
  helperChipText: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  weekText: { width: '14.28%', textAlign: 'center', fontSize: 11, fontWeight: '700', color: '#94A3B8' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center' },
  dayPill: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  todayRing: { borderWidth: 1.5, borderColor: '#0F766E' },
  dayText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  dayTextSelected: { color: '#FFFFFF', fontWeight: '800' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  footerMeta: { fontSize: 12, fontWeight: '600', color: '#475569', flexShrink: 1 },
  doneBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 10 },
  doneText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});
