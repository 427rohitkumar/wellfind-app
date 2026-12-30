import * as React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, COLORS, Screen } from '@/components/wf';
import { MOCK_ACADEMIC_FEES, MOCK_MONTHLY_BARS, MOCK_REGISTRATION_FEES } from './fees-mock-data';

type FeeTab = 'academic' | 'registration';
const MONTH_FILTERS = [
  { key: 'all', label: 'All' },
  { key: '2026-12', label: 'Dec 2026' },
  { key: '2026-11', label: 'Nov 2026' },
  { key: '2026-10', label: 'Oct 2026' },
] as const;

function fmtInr(n: number) {
  return `₹${n.toLocaleString('en-IN')}`;
}

function CategoryTabs({ value, onChange }: { value: FeeTab; onChange: (t: FeeTab) => void }) {
  return (
    <View style={s.tabTrack}>
      {([
        { key: 'academic', label: 'Academic Fees' },
        { key: 'registration', label: 'Registration Fees' },
      ] as const).map((t) => {
        const active = value === t.key;
        return (
          <Pressable key={t.key} style={[s.tabBtn, active && s.tabBtnActive]} onPress={() => onChange(t.key)}>
            <Text style={[s.tabText, active && s.tabTextActive]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function MonthlyEarningsReport() {
  const maxBar = Math.max(...MOCK_MONTHLY_BARS.map(b => b.amount), 1);
  const thisMoPaid = MOCK_ACADEMIC_FEES.filter(r => r.monthKey === '2026-12' && r.status === 'paid').reduce((a, r) => a + r.amount, 0);
  const thisMoPending = MOCK_ACADEMIC_FEES.filter(r => r.monthKey === '2026-12' && r.status === 'pending').reduce((a, r) => a + r.amount, 0);
  const lastMoPaid = MOCK_ACADEMIC_FEES.filter(r => r.monthKey === '2026-11' && r.status === 'paid').reduce((a, r) => a + r.amount, 0);

  return (
    <Card style={s.reportCard}>
      <View style={s.reportHead}>
        <Text style={s.cardHeading}>Monthly Earnings Report</Text>
        <Text style={s.samplePill}>Sample Data</Text>
      </View>

      <View style={s.kpiGrid}>
        <View style={[s.kpiBox, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
          <Text style={[s.kpiVal, { color: '#059669' }]}>{fmtInr(thisMoPaid)}</Text>
          <Text style={s.kpiLbl}>This Month (Dec)</Text>
        </View>
        <View style={[s.kpiBox, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
          <Text style={[s.kpiVal, { color: '#B45309' }]}>{fmtInr(thisMoPending)}</Text>
          <Text style={s.kpiLbl}>Pending (Dec)</Text>
        </View>
        <View style={s.kpiBox}>
          <Text style={s.kpiVal}>{fmtInr(lastMoPaid)}</Text>
          <Text style={s.kpiLbl}>Last Month (Nov)</Text>
        </View>
        <View style={[s.kpiBox, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
          <Text style={[s.kpiVal, { color: '#1D4ED8' }]}>{fmtInr(13000)}</Text>
          <Text style={s.kpiLbl}>Next Mo (Jan Est.)</Text>
        </View>
      </View>

      <View style={s.barChart}>
        {MOCK_MONTHLY_BARS.map((bar) => {
          const pct = Math.max(18, Math.round((bar.amount / maxBar) * 100));
          return (
            <View key={bar.label} style={s.barCol}>
              <Text style={s.barVal}>{`₹${(bar.amount / 1000).toFixed(1)}k`}</Text>
              <View style={s.barTrack}>
                <View style={[s.barFill, { height: `${pct}%` }, bar.isProjected && s.barFillProj]} />
              </View>
              <Text style={s.barLbl}>{bar.label}</Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function AcademicFeesTab() {
  const [month, setMonth] = React.useState<'all' | '2026-12' | '2026-11' | '2026-10'>('all');
  const [status, setStatus] = React.useState<'all' | 'paid' | 'pending'>('all');
  const shown = MOCK_ACADEMIC_FEES.filter(r => (month === 'all' || r.monthKey === month) && (status === 'all' || r.status === status));

  return (
    <View style={s.sectionStack}>
      <MonthlyEarningsReport />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
        {MONTH_FILTERS.map(f => (
          <Pressable key={f.key} style={[s.chip, month === f.key && s.chipActive]} onPress={() => setMonth(f.key)}>
            <Text style={[s.chipText, month === f.key && s.chipTextActive]}>{f.label}</Text>
          </Pressable>
        ))}
        <View style={s.chipDivider} />
        {(['all', 'paid', 'pending'] as const).map(st => (
          <Pressable key={st} style={[s.chip, status === st && s.chipDark]} onPress={() => setStatus(st)}>
            <Text style={[s.chipText, status === st && s.chipTextActive]}>
              {st === 'all' ? 'All Status' : st.charAt(0).toUpperCase() + st.slice(1)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <Card style={s.tableCard}>
        <Text style={s.cardHeading}>Monthly Payment History</Text>
        <View style={s.tHead}>
          <Text style={[s.th, { flex: 1.5 }]}>Student / Month</Text>
          <Text style={[s.th, { flex: 0.85, textAlign: 'right' }]}>Fee</Text>
          <Text style={[s.th, { flex: 0.78, textAlign: 'center' }]}>Status</Text>
          <Text style={[s.th, { flex: 0.95, textAlign: 'right' }]}>Date</Text>
        </View>
        {shown.length === 0
          ? <Text style={s.emptyTxt}>No fee entries match this filter.</Text>
          : shown.map((row, idx) => (
              <View key={row.id} style={[s.tRow, idx % 2 === 1 && s.tRowAlt]}>
                <View style={{ flex: 1.5 }}>
                  <Text style={s.tdBold} numberOfLines={1}>{row.studentName}</Text>
                  <Text style={s.tdSub} numberOfLines={1}>{`${row.monthLabel} · ${row.mode}`}</Text>
                </View>
                <Text style={[s.tdBold, { flex: 0.85, textAlign: 'right', color: '#0F766E' }]}>{fmtInr(row.amount)}</Text>
                <View style={{ flex: 0.78, alignItems: 'center' }}>
                  <View style={[s.statusPill, row.status === 'paid' ? s.pillPaid : s.pillPending]}>
                    <Text style={[s.statusTxt, row.status === 'paid' ? s.txtPaid : s.txtPending]}>{row.status.toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={[s.tdSub, { flex: 0.95, textAlign: 'right' }]} numberOfLines={1}>{row.date}</Text>
              </View>
            ))}
      </Card>
    </View>
  );
}

function RegistrationFeesTab() {
  const active = MOCK_REGISTRATION_FEES[0];

  return (
    <View style={s.sectionStack}>
      <Card style={s.reportCard}>
        <View style={s.reportHead}>
          <Text style={s.cardHeading}>Active Visibility Plan</Text>
          <View style={[s.statusPill, s.pillPaid]}>
            <Text style={[s.statusTxt, s.txtPaid]}>ACTIVE</Text>
          </View>
        </View>
        <View style={s.planHero}>
          <View style={{ flex: 1 }}>
            <Text style={s.planName}>{active.planLabel}</Text>
            <Text style={s.tdSub}>{active.duration}</Text>
          </View>
          <Text style={s.planPrice}>{fmtInr(active.amount)}</Text>
        </View>
        <View style={s.planMetaRow}>
          <Text style={s.planMetaKey}>Valid Period</Text>
          <Text style={s.planMetaVal}>{`${active.validFrom} → ${active.validUntil}`}</Text>
        </View>
        <View style={s.planMetaRow}>
          <Text style={s.planMetaKey}>Reference ID</Text>
          <Text style={s.planMetaVal}>{active.reference}</Text>
        </View>
        <Text style={s.planNote}>
          Platform visibility fee only — keeps your pin live on the parent map. (Document verification is separate.)
        </Text>
      </Card>

      <View style={s.tiersRow}>
        <View style={[s.tierBox, s.tierBoxActive]}>
          <Text style={s.tierTitle}>3 Months</Text>
          <Text style={s.tierPrice}>₹299</Text>
          <Text style={s.tierSub}>Quarterly · 90 days</Text>
        </View>
        <View style={s.tierBox}>
          <Text style={s.tierTitle}>6 Months</Text>
          <Text style={s.tierPrice}>₹499</Text>
          <Text style={[s.tierSub, { color: '#0F766E', fontWeight: '800' }]}>Half-Yearly · Best Value</Text>
        </View>
      </View>

      <Card style={s.tableCard}>
        <View style={s.reportHead}>
          <Text style={s.cardHeading}>Registration Payment History</Text>
          <Text style={s.samplePill}>Sample Data</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ minWidth: 420 }}>
            <View style={s.tHead}>
              <Text style={[s.th, { width: 120 }]}>Plan</Text>
              <Text style={[s.th, { width: 70, textAlign: 'right' }]}>Amount</Text>
              <Text style={[s.th, { width: 100, textAlign: 'center' }]}>Validity</Text>
              <Text style={[s.th, { width: 70, textAlign: 'center' }]}>Status</Text>
              <Text style={[s.th, { width: 85, textAlign: 'right' }]}>Paid On</Text>
            </View>
            {MOCK_REGISTRATION_FEES.map((row, idx) => (
              <View key={row.id} style={[s.tRow, idx % 2 === 1 && s.tRowAlt]}>
                <View style={{ width: 120 }}>
                  <Text style={s.tdBold}>{row.planLabel}</Text>
                  <Text style={s.tdSub} numberOfLines={1}>{row.reference}</Text>
                </View>
                <Text style={[s.tdBold, { width: 70, textAlign: 'right', color: '#0F766E' }]}>{fmtInr(row.amount)}</Text>
                <Text style={[s.tdSub, { width: 100, textAlign: 'center' }]}>{`${row.validFrom.slice(0, 6)}–${row.validUntil.slice(0, 6)}`}</Text>
                <View style={{ width: 70, alignItems: 'center' }}>
                  <View style={[s.statusPill, row.status === 'active' ? s.pillPaid : s.pillMuted]}>
                    <Text style={[s.statusTxt, row.status === 'active' ? s.txtPaid : s.txtMuted]}>{row.status.toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={[s.tdSub, { width: 85, textAlign: 'right' }]}>{row.paidOn}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </Card>
    </View>
  );
}

/** Fees & History (Model 2): Academic Fees (default) and Registration Fees (3/6 mo plans). */
export function PaymentsScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = React.useState<FeeTab>('academic');

  return (
    <Screen title="Fees & History" subtitle="Academic earnings & visibility plans" bottomInset={insets.bottom + 70}>
      <CategoryTabs value={tab} onChange={setTab} />
      {tab === 'academic' ? <AcademicFeesTab /> : <RegistrationFeesTab />}
    </Screen>
  );
}

const s = StyleSheet.create({
  tabTrack: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 12, padding: 3, marginBottom: 14 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabBtnActive: { backgroundColor: COLORS.navy },
  tabText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  sectionStack: { gap: 12 },
  reportCard: { gap: 10 },
  reportHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardHeading: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  samplePill: { fontSize: 10, fontWeight: '800', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 999 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiBox: { width: '48.5%', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 10, gap: 2 },
  kpiVal: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  kpiLbl: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  barChart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, paddingTop: 6, height: 108 },
  barCol: { flex: 1, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' },
  barVal: { fontSize: 10, fontWeight: '700', color: '#475569' },
  barTrack: { width: '70%', flex: 1, maxHeight: 68, backgroundColor: '#F1F5F9', borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', backgroundColor: COLORS.teal, borderRadius: 6 },
  barFillProj: { backgroundColor: '#3B82F6' },
  barLbl: { fontSize: 11, fontWeight: '700', color: '#334155' },
  chipRow: { gap: 6, paddingVertical: 2, alignItems: 'center' },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  chipDark: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  chipDivider: { width: 1, height: 18, backgroundColor: '#CBD5E1', marginHorizontal: 2 },
  tableCard: { gap: 8, paddingHorizontal: 12, paddingVertical: 12 },
  tHead: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 6, backgroundColor: '#F1F5F9', borderRadius: 8 },
  th: { fontSize: 10.5, fontWeight: '800', color: '#475569', textTransform: 'uppercase' },
  tRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  tRowAlt: { backgroundColor: '#F8FAFC' },
  tdBold: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  tdSub: { fontSize: 10.5, fontWeight: '500', color: '#64748B' },
  statusPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  pillPaid: { backgroundColor: '#DCFCE7' },
  pillPending: { backgroundColor: '#FEF3C7' },
  pillMuted: { backgroundColor: '#E2E8F0' },
  statusTxt: { fontSize: 9, fontWeight: '800' },
  txtPaid: { color: '#15803D' },
  txtPending: { color: '#B45309' },
  txtMuted: { color: '#475569' },
  emptyTxt: { fontSize: 12, color: '#64748B', textAlign: 'center', paddingVertical: 16 },
  planHero: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', borderRadius: 12, padding: 12 },
  planName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  planPrice: { fontSize: 20, fontWeight: '900', color: '#0F766E' },
  planMetaRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  planMetaKey: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  planMetaVal: { fontSize: 12, color: '#0F172A', fontWeight: '700' },
  planNote: { fontSize: 11, color: '#64748B', lineHeight: 16 },
  tiersRow: { flexDirection: 'row', gap: 10 },
  tierBox: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 12, alignItems: 'center', gap: 2 },
  tierBoxActive: { borderColor: COLORS.teal, backgroundColor: '#F0FDFA' },
  tierTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  tierPrice: { fontSize: 18, fontWeight: '900', color: '#0F766E' },
  tierSub: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
});
