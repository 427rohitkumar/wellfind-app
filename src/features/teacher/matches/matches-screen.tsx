import type { AllocationHistoryItem, HistoryStatus } from './history-mock-data';
import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, COLORS, Screen } from '@/components/wf';
import { MOCK_ALLOCATION_HISTORY } from './history-mock-data';

const STATUS_META: Record<HistoryStatus, { label: string; bg: string; color: string }> = {
  active: { label: 'ACTIVE', bg: '#DCFCE7', color: '#15803D' },
  completed: { label: 'COMPLETED', bg: '#DBEAFE', color: '#1D4ED8' },
  declined: { label: 'DECLINED', bg: '#FEE2E2', color: '#B91C1C' },
};

function RatioGraphsCard({ items }: { items: AllocationHistoryItem[] }) {
  const taught = items.filter(i => i.status !== 'declined');
  const totalTaught = taught.length || 1;
  const maleCount = taught.filter(i => i.gender === 'male').length;
  const femaleCount = taught.filter(i => i.gender === 'female').length;
  const malePct = Math.round((maleCount / totalTaught) * 100);
  const femalePct = 100 - malePct;

  const activeCnt = items.filter(i => i.status === 'active').length;
  const completedCnt = items.filter(i => i.status === 'completed').length;
  const declinedCnt = items.filter(i => i.status === 'declined').length;
  const allTotal = items.length || 1;

  return (
    <Card style={s.graphCard}>
      <View style={s.graphHead}>
        <Text style={s.cardTitle}>Student Insights</Text>
        <Text style={s.samplePill}>Sample Data</Text>
      </View>

      <View style={s.ratioBlock}>
        <View style={s.ratioLabelRow}>
          <Text style={s.ratioTitle}>Male / Female Ratio</Text>
          <Text style={s.ratioMeta}>{`Male ${maleCount} (${malePct}%) · Female ${femaleCount} (${femalePct}%)`}</Text>
        </View>
        <View style={s.stackedBar}>
          <View style={[s.barSeg, { flex: Math.max(maleCount, 0.2), backgroundColor: '#3B82F6' }]} />
          <View style={[s.barSeg, { flex: Math.max(femaleCount, 0.2), backgroundColor: '#EC4899' }]} />
        </View>
      </View>

      <View style={s.ratioBlock}>
        <View style={s.ratioLabelRow}>
          <Text style={s.ratioTitle}>Allocation Status</Text>
          <Text style={s.ratioMeta}>{`Active ${activeCnt} · Done ${completedCnt} · Declined ${declinedCnt}`}</Text>
        </View>
        <View style={s.stackedBar}>
          {activeCnt > 0 ? <View style={[s.barSeg, { flex: activeCnt / allTotal, backgroundColor: '#16A34A' }]} /> : null}
          {completedCnt > 0 ? <View style={[s.barSeg, { flex: completedCnt / allTotal, backgroundColor: '#2563EB' }]} /> : null}
          {declinedCnt > 0 ? <View style={[s.barSeg, { flex: declinedCnt / allTotal, backgroundColor: '#EF4444' }]} /> : null}
        </View>
      </View>
    </Card>
  );
}

function HistoryDetailModal({ item, onClose }: { item: AllocationHistoryItem | null; onClose: () => void }) {
  if (!item)
    return null;
  const meta = STATUS_META[item.status];
  const dateRange = item.endDate ? `${item.startDate} → ${item.endDate}` : `${item.startDate} → Present`;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.modalCard} onPress={e => e.stopPropagation()}>
          <View style={s.modalHead}>
            <View style={[s.avatar, item.gender === 'female' ? s.avatarFemale : s.avatarMale]}>
              <Text style={s.avatarTxt}>{item.studentName.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.modalName}>{item.studentName}</Text>
              <Text style={s.tdSub}>{`${item.studentClass} · ${item.board} · ${item.gender === 'female' ? 'Female' : 'Male'}`}</Text>
            </View>
            <View style={[s.pill, { backgroundColor: meta.bg }]}>
              <Text style={[s.pillTxt, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>

          <View style={s.detailBox}>
            <DetailLine label="Subjects" value={item.subjects} />
            <DetailLine label="Period" value={dateRange} />
            <DetailLine label="Schedule" value={item.timing} />
            <DetailLine label="Locality" value={item.locality} />
            <DetailLine label="Sessions Taught" value={String(item.sessionsTaught)} />
          </View>

          {item.note ? <Text style={s.noteTxt}>{item.note}</Text> : null}

          <Pressable style={s.closeBtn} onPress={onClose}>
            <Text style={s.closeTxt}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.dRow}>
      <Text style={s.dKey}>{label}</Text>
      <Text style={s.dVal}>{value}</Text>
    </View>
  );
}

function HistoryRow({ item, onPress }: { item: AllocationHistoryItem; onPress: () => void }) {
  const meta = STATUS_META[item.status];
  const period = item.endDate ? `${item.startDate} – ${item.endDate}` : `Since ${item.startDate}`;

  return (
    <Pressable style={s.rowCard} onPress={onPress}>
      <View style={[s.avatar, item.gender === 'female' ? s.avatarFemale : s.avatarMale]}>
        <Text style={s.avatarTxt}>{item.studentName.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={s.rowTop}>
          <Text style={s.rowName} numberOfLines={1}>{item.studentName}</Text>
          <View style={[s.pill, { backgroundColor: meta.bg }]}>
            <Text style={[s.pillTxt, { color: meta.color }]}>{meta.label}</Text>
          </View>
        </View>
        <Text style={s.tdSub} numberOfLines={1}>{`${item.studentClass} · ${item.board} · ${item.subjects}`}</Text>
        <Text style={s.rowMeta} numberOfLines={1}>{`${period} · ${item.timing}`}</Text>
      </View>
    </Pressable>
  );
}

/** Allocation History (Model 2): teaching history, active/completed students & gender ratio (no earnings). */
export function MatchesScreen() {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = React.useState<'all' | HistoryStatus>('all');
  const [selected, setSelected] = React.useState<AllocationHistoryItem | null>(null);
  const items = MOCK_ALLOCATION_HISTORY;
  const shown = items.filter(i => (filter === 'all' ? true : i.status === filter));
  const taughtCount = items.filter(i => i.status !== 'declined').length;
  const activeCount = items.filter(i => i.status === 'active').length;
  const completedCount = items.filter(i => i.status === 'completed').length;

  return (
    <Screen title="Allocation History" subtitle="Students you have taught & active batches" bottomInset={insets.bottom + 70}>
      <View style={s.kpiRow}>
        <View style={s.kpiCard}>
          <Text style={[s.kpiNum, { color: COLORS.navy }]}>{String(taughtCount)}</Text>
          <Text style={s.kpiLbl}>Total Taught</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
          <Text style={[s.kpiNum, { color: '#059669' }]}>{String(activeCount)}</Text>
          <Text style={s.kpiLbl}>Active Now</Text>
        </View>
        <View style={[s.kpiCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
          <Text style={[s.kpiNum, { color: '#1D4ED8' }]}>{String(completedCount)}</Text>
          <Text style={s.kpiLbl}>Completed</Text>
        </View>
      </View>

      <RatioGraphsCard items={items} />

      <View style={s.filterRow}>
        {(['all', 'active', 'completed', 'declined'] as const).map((key) => {
          const active = filter === key;
          const cnt = key === 'all' ? items.length : items.filter(i => i.status === key).length;
          return (
            <Pressable key={key} style={[s.chip, active && s.chipActive]} onPress={() => setFilter(key)}>
              <Text style={[s.chipTxt, active && s.chipTxtActive]}>{`${key.charAt(0).toUpperCase() + key.slice(1)} (${cnt})`}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={s.list}>
        {shown.length === 0
          ? <Text style={s.empty}>No students in this filter.</Text>
          : shown.map(item => <HistoryRow key={item.id} item={item} onPress={() => setSelected(item)} />)}
      </View>

      <HistoryDetailModal item={selected} onClose={() => setSelected(null)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiCard: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 12, alignItems: 'center', gap: 2 },
  kpiNum: { fontSize: 20, fontWeight: '900' },
  kpiLbl: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  graphCard: { gap: 12, marginBottom: 12 },
  graphHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  samplePill: { fontSize: 10, fontWeight: '800', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 999 },
  ratioBlock: { gap: 5 },
  ratioLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  ratioTitle: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  ratioMeta: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  stackedBar: { flexDirection: 'row', height: 10, borderRadius: 999, overflow: 'hidden', backgroundColor: '#F1F5F9', gap: 2 },
  barSeg: { height: '100%', borderRadius: 999 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  chipTxt: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  chipTxtActive: { color: '#FFFFFF' },
  list: { gap: 8 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 12 },
  avatar: { width: 42, height: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  avatarMale: { backgroundColor: '#DBEAFE' },
  avatarFemale: { backgroundColor: '#FCE7F3' },
  avatarTxt: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  rowName: { flex: 1, fontSize: 14, fontWeight: '800', color: '#0F172A' },
  tdSub: { fontSize: 11.5, color: '#64748B', fontWeight: '500' },
  rowMeta: { fontSize: 11, color: '#0F766E', fontWeight: '700' },
  pill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontSize: 9, fontWeight: '800' },
  empty: { textAlign: 'center', color: '#64748B', fontSize: 13, paddingVertical: 20 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.54)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 12 },
  modalHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalName: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  detailBox: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 11, gap: 6 },
  dRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  dKey: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  dVal: { fontSize: 12, color: '#0F172A', fontWeight: '700', textAlign: 'right', flex: 1 },
  noteTxt: { fontSize: 12, color: '#334155', lineHeight: 17, fontStyle: 'italic' },
  closeBtn: { backgroundColor: COLORS.navy, borderRadius: 11, paddingVertical: 11, alignItems: 'center' },
  closeTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
