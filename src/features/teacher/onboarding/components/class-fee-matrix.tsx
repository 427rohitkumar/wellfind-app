import type { TeachingScheduleType } from '../api';
import * as React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

export type FeeMatrixMap = Record<string, string>;
export type ClassScheduleMap = Record<string, TeachingScheduleType>;

export function feeMatrixKey(studentClass: string, board: string): string {
  return `${studentClass}__${board}`;
}

const SCHEDULE_PILLS: Array<{ key: TeachingScheduleType; short: string }> = [
  { key: 'mon_fri', short: 'Mon–Fri' },
  { key: 'mon_sat', short: 'Mon–Sat' },
  { key: 'mon_sun', short: 'Mon–Sun' },
  { key: 'alternate', short: 'Alternate' },
];

function ClassFeeItemRow({
  studentClass,
  boards,
  fees,
  onChange,
  activeSchedule,
  onClassScheduleChange,
}: {
  studentClass: string;
  boards: string[];
  fees: FeeMatrixMap;
  onChange: (next: FeeMatrixMap) => void;
  activeSchedule: TeachingScheduleType;
  onClassScheduleChange?: (studentClass: string, schedule: TeachingScheduleType) => void;
}) {
  return (
    <View style={styles.classItem}>
      <View style={styles.classTopRow}>
        <Text style={styles.clsText}>{studentClass}</Text>
        {onClassScheduleChange
          ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.miniScheduleRow}
              >
                {SCHEDULE_PILLS.map((pill) => {
                  const active = activeSchedule === pill.key;
                  return (
                    <Pressable
                      key={pill.key}
                      style={[styles.miniPill, active && styles.miniPillActive]}
                      onPress={() => onClassScheduleChange(studentClass, pill.key)}
                    >
                      <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                        {pill.short}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )
          : null}
      </View>

      <View style={styles.boardRows}>
        {boards.map((brd) => {
          const k = feeMatrixKey(studentClass, brd);
          return (
            <View key={k} style={styles.boardRow}>
              <Text style={styles.brdText}>{brd}</Text>
              <View style={styles.feeCol}>
                <Text style={styles.rupee}>₹</Text>
                <TextInput
                  style={styles.feeInput}
                  value={fees[k] ?? ''}
                  onChangeText={(val) => {
                    onChange({ ...fees, [k]: val.replace(/\D/g, '') });
                  }}
                  placeholder="0"
                  placeholderTextColor="#64748B"
                  keyboardType="number-pad"
                  selectTextOnFocus
                />
                <Text style={styles.perMo}>/mo</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function ClassFeeMatrixCard({
  classes,
  boards,
  fees,
  onChange,
  defaultSchedule,
  classSchedules,
  onClassScheduleChange,
}: {
  classes: string[];
  boards: string[];
  fees: FeeMatrixMap;
  onChange: (next: FeeMatrixMap) => void;
  defaultSchedule: TeachingScheduleType;
  classSchedules?: ClassScheduleMap;
  onClassScheduleChange?: (studentClass: string, schedule: TeachingScheduleType) => void;
}) {
  const [quickFee, setQuickFee] = React.useState('');

  React.useEffect(() => {
    if (classes.length === 0 || boards.length === 0)
      return;
    let changed = false;
    const next: FeeMatrixMap = { ...fees };
    for (const cls of classes) {
      for (const brd of boards) {
        const k = feeMatrixKey(cls, brd);
        if (next[k] === undefined) {
          next[k] = '3500';
          changed = true;
        }
      }
    }
    if (changed)
      onChange(next);
  }, [classes, boards, fees, onChange]);

  if (classes.length === 0 || boards.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          Select at least one Class and Board in Academic Info to set class & board-wise monthly fees.
        </Text>
      </View>
    );
  }

  const applyAll = () => {
    const clean = quickFee.replace(/\D/g, '');
    if (!clean)
      return;
    const next: FeeMatrixMap = { ...fees };
    for (const cls of classes) {
      for (const brd of boards) {
        next[feeMatrixKey(cls, brd)] = clean;
      }
    }
    onChange(next);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Class & Board Monthly Fees (₹ / month)</Text>
        <Text style={styles.metaText}>
          {classes.length}
          {' '}
          {classes.length === 1 ? 'Class' : 'Classes'}
          {' · '}
          {boards.length}
          {' '}
          {boards.length === 1 ? 'Board' : 'Boards'}
        </Text>
      </View>

      <View style={styles.quickRow}>
        <TextInput
          style={styles.quickInput}
          value={quickFee}
          onChangeText={val => setQuickFee(val.replace(/\D/g, ''))}
          placeholder="Quick-fill all e.g. 3500"
          placeholderTextColor="#64748B"
          keyboardType="number-pad"
        />
        <Pressable style={styles.applyBtn} onPress={applyAll}>
          <Text style={styles.applyBtnText}>Apply All</Text>
        </Pressable>
      </View>

      <View style={styles.list}>
        {classes.map(cls => (
          <ClassFeeItemRow
            key={cls}
            studentClass={cls}
            boards={boards}
            fees={fees}
            onChange={onChange}
            activeSchedule={classSchedules?.[cls] ?? defaultSchedule}
            onClassScheduleChange={onClassScheduleChange}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyBox: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2B416D',
  },
  emptyText: { fontSize: 12, color: '#94A3B8', lineHeight: 18 },
  container: {
    gap: 10,
    marginTop: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heading: { fontSize: 13, fontWeight: '700', color: '#FFFFFF', flex: 1 },
  metaText: { fontSize: 11, fontWeight: '600', color: '#35D0BA' },
  quickRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  quickInput: {
    flex: 1,
    backgroundColor: 'transparent',
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingHorizontal: 0,
    paddingVertical: 8,
    fontSize: 13,
    color: '#FFFFFF',
  },
  applyBtn: {
    backgroundColor: '#35D0BA',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  applyBtnText: { color: '#081426', fontSize: 12, fontWeight: '800' },
  list: { marginTop: 2, gap: 10 },
  classItem: {
    backgroundColor: '#152544',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  classTopRow: {
    gap: 6,
  },
  clsText: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  miniScheduleRow: {
    flexDirection: 'row',
    gap: 6,
    paddingRight: 8,
  },
  miniPill: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: 'transparent',
  },
  miniPillActive: {
    borderColor: '#35D0BA',
    backgroundColor: '#0E4C53',
  },
  miniPillText: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  miniPillTextActive: { color: '#35D0BA' },
  boardRows: { gap: 4 },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  brdText: { fontSize: 12, fontWeight: '600', color: '#CBD5E1' },
  feeCol: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rupee: { fontSize: 13, fontWeight: '700', color: '#35D0BA' },
  feeInput: {
    width: 78,
    backgroundColor: 'transparent',
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingHorizontal: 2,
    paddingVertical: 4,
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'right',
  },
  perMo: { fontSize: 12, color: '#94A3B8' },
});
