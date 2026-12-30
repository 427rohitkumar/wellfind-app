import type ViewShotType from 'react-native-view-shot';
import type { SmartTrackingOverview } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path } from 'react-native-svg';

import { getErrorMessage } from '@/lib/api/client';
import {
  confirmFeeReceipt,
  fetchMonthlyReport,
  getMonthlyReportPdfUrl,
  updateSmartTrackingEntitlement,
} from './api';
import { SimpleBarChart, SimplePieChart } from './monthly-report-detail-screen';

// eslint-disable-next-line unused-imports/no-unused-vars
function loadViewShot(): (typeof ViewShotType) | null {
  try {
    const mod = require('react-native-view-shot');
    return (mod?.default ?? mod) as typeof ViewShotType;
  }
  catch {
    return null;
  }
}

// eslint-disable-next-line unused-imports/no-unused-vars
function loadRNShare(): { open: (opts: Record<string, unknown>) => Promise<unknown> } | null {
  try {
    const mod = require('react-native-share');
    return (mod?.default ?? mod) ?? null;
  }
  catch {
    return null;
  }
}

// eslint-disable-next-line unused-imports/no-unused-vars
function loadExpoSharing(): { isAvailableAsync: () => Promise<boolean>; shareAsync: (uri: string, opts?: Record<string, unknown>) => Promise<void> } | null {
  try {
    return require('expo-sharing');
  }
  catch {
    return null;
  }
}

function fmtMonthLabel(monthKey: string): string {
  const m = String(monthKey || '').match(/^(\d{4})-(\d{2})$/);
  if (!m)
    return monthKey;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  if (Number.isNaN(d.getTime()))
    return monthKey;
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function fmtShortDate(iso?: string | null): string {
  if (!iso)
    return '—';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m)
    return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime()))
    return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function fmtDateDMY(iso?: string | null): string {
  if (!iso)
    return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m)
    return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()))
    return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function daysBetweenUTC(startIso: string, endIso: string): number {
  const s = new Date(`${startIso.slice(0, 10)}T00:00:00Z`).getTime();
  const e = new Date(`${endIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e))
    return 0;
  return Math.max(0, Math.round((e - s) / 86_400_000));
}

function CalendarIcon({ color = '#0F766E', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM16 2v4M8 2v4M3 10h18" />
    </Svg>
  );
}

function ClockIcon({ color = '#0F766E', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2" />
    </Svg>
  );
}

// eslint-disable-next-line unused-imports/no-unused-vars
function ChevronToggleIcon({ expanded }: { expanded: boolean }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <Path d={expanded ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'} />
    </Svg>
  );
}

function AnalyticsHeroCard({ data }: { data: SmartTrackingOverview }) {
  const { feeLedger, entitlement } = data;
  const isParent = data.role === 'parent';
  const bc = entitlement.billingCycle;
  const agreed = feeLedger.agreedMonthlyFee || 0;
  const startIso = bc?.cycleStartDate || `${data.monthKey}-01`;
  const endIso = bc?.cycleEndDate || data.todayKey;
  const totalDays = Math.max(1, bc ? daysBetweenUTC(startIso, endIso) + 1 : 30);
  const daysLeft = bc ? Math.max(0, bc.daysRemaining) : Math.max(0, totalDays - Number(data.todayKey.slice(8, 10) || 1));
  const elapsed = Math.max(1, Math.min(totalDays, totalDays - daysLeft));
  const sliderPct = Math.max(4, Math.min(100, Math.round((elapsed / totalDays) * 100)));

  const parentPaid = feeLedger.paymentStatus === 'paid' || feeLedger.paymentStatus === 'partial' || (feeLedger.totalPaid ?? 0) > 0;
  const statusLabel = isParent
    ? (parentPaid ? 'PAID' : 'UNPAID')
    : 'PENDING';
  const statusValue = isParent
    ? (parentPaid ? 'Paid' : 'Unpaid')
    : 'Pending';
  const statusTone: 'green' | 'amber' | 'red' = isParent
    ? (parentPaid ? 'green' : 'red')
    : 'amber';
  const subtitle = isParent
    ? 'Paid via Wellfind Academic · QR / Online'
    : `Payout on ${fmtShortDate(endIso)} · Post-paid via Wellfind`;

  return (
    <View style={styles.heroCard}>
      <View style={styles.rowBetween}>
        <View style={{ gap: 2, flex: 1 }}>
          <Text style={styles.heroTitle}>{fmtMonthLabel(data.monthKey)}</Text>
          <Text style={styles.metaText}>{subtitle}</Text>
        </View>
        <View
          style={[
            styles.pillBadge,
            statusTone === 'green' ? styles.bgGreen : statusTone === 'amber' ? styles.bgAmber : styles.bgRed,
          ]}
        >
          <Text
            style={[
              styles.pillBadgeText,
              { color: statusTone === 'green' ? '#15803D' : statusTone === 'amber' ? '#B45309' : '#B91C1C' },
            ]}
          >
            {statusLabel}
          </Text>
        </View>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpi}>
          <Text style={styles.kpiVal}>{`${feeLedger.confirmedClasses}/${feeLedger.expectedClasses}`}</Text>
          <Text style={styles.kpiLbl}>{`Classes (${feeLedger.attendancePercent}%)`}</Text>
        </View>
        <View style={styles.kpi}>
          <Text style={styles.kpiVal}>{`₹${agreed.toLocaleString('en-IN')}`}</Text>
          <Text style={styles.kpiLbl}>{isParent ? 'Monthly Fee' : 'Monthly Payout'}</Text>
        </View>
        <View
          style={[
            styles.kpi,
            statusTone === 'green' ? styles.kpiGood : statusTone === 'amber' ? styles.kpiPending : styles.kpiDue,
          ]}
        >
          <Text
            style={[
              styles.kpiVal,
              { color: statusTone === 'green' ? '#15803D' : statusTone === 'amber' ? '#B45309' : '#DC2626' },
            ]}
          >
            {statusValue}
          </Text>
          <Text style={styles.kpiLbl}>{isParent ? 'Fee Status' : 'Payout Status'}</Text>
        </View>
      </View>

      {/* Month Countdown Slider */}
      <View style={styles.sliderBox}>
        <View style={styles.rowBetween}>
          <Text style={styles.sliderTodayText}>{`Today: ${fmtShortDate(data.todayKey)}`}</Text>
          <Text style={styles.sliderLeftText}>{`${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}</Text>
        </View>
        <View style={styles.sliderTrack}>
          <View style={[styles.sliderFill, { width: `${sliderPct}%` }]} />
          <View style={[styles.sliderThumb, { left: `${sliderPct}%` }]} />
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.sliderEdgeLbl}>{fmtShortDate(startIso)}</Text>
          <Text style={styles.sliderEdgeLbl}>{`Day ${elapsed} of ${totalDays}`}</Text>
          <Text style={styles.sliderEdgeLbl}>{fmtShortDate(endIso)}</Text>
        </View>
      </View>
    </View>
  );
}

// eslint-disable-next-line unused-imports/no-unused-vars
function TimingQuickRow({
  slot,
  schedule,
  onOpenSchedule,
}: {
  slot?: string;
  schedule?: string;
  onOpenSchedule?: () => void;
}) {
  const displaySlot = (slot || '').split('·')[0]?.trim() || 'Timing not set';
  return (
    <Pressable
      style={({ pressed }) => [styles.timingCard, pressed && onOpenSchedule && { opacity: 0.85 }]}
      onPress={onOpenSchedule}
      disabled={!onOpenSchedule}
    >
      <View style={styles.timingIconBox}>
        <ClockIcon color="#0F766E" size={16} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={styles.timingTitle}>{displaySlot}</Text>
        <Text style={styles.metaText} numberOfLines={1}>
          {schedule || 'Tap to view monthly schedule & attendance calendar'}
        </Text>
      </View>
      {onOpenSchedule
        ? (
            <View style={styles.calLinkPill}>
              <CalendarIcon color="#0F766E" size={13} />
              <Text style={styles.calLinkText}>Calendar</Text>
            </View>
          )
        : null}
    </Pressable>
  );
}

function RecordsTabCard({
  data,
  isParent,
  onConfirmReceipt,
}: {
  data: SmartTrackingOverview;
  isParent: boolean;
  onConfirmReceipt: (id: number) => void;
}) {
  const [activeTab, setActiveTab] = React.useState<'payments' | 'logs'>('payments');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [payFilter, setPayFilter] = React.useState<'all' | 'upi' | 'bank' | 'cash' | 'online' | 'verified'>('all');
  const { payments, scheduleRequests } = data;
  // Teachers only see Wellfind-to-teacher payouts (never parent-to-Wellfind advance receipts).
  const visiblePayments = React.useMemo(
    () => (isParent ? payments : payments.filter(p => p.markedByRole === 'teacher' && p.paymentMethod !== 'online')),
    [isParent, payments],
  );
  const filteredPayments = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visiblePayments.filter((p) => {
      if (payFilter === 'verified' && !(p.parentConfirmed && p.teacherConfirmed))
        return false;
      if (payFilter !== 'all' && payFilter !== 'verified' && p.paymentMethod !== payFilter)
        return false;
      if (!q)
        return true;
      const hay = `${p.receiptNumber} ${p.amountPaid} ${p.paymentMethod} ${fmtDateDMY(p.paidAt)} ${p.referenceNote || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [visiblePayments, searchQuery, payFilter]);

  const filterOptions: { key: typeof payFilter; label: string }[] = isParent
    ? [
        { key: 'all', label: 'All' },
        { key: 'online', label: 'Online' },
        { key: 'upi', label: 'UPI' },
        { key: 'bank', label: 'Bank' },
        { key: 'cash', label: 'Cash' },
        { key: 'verified', label: 'Verified' },
      ]
    : [
        { key: 'all', label: 'All' },
        { key: 'verified', label: 'Paid' },
        { key: 'upi', label: 'UPI' },
        { key: 'bank', label: 'Bank' },
      ];

  const totalCount = visiblePayments.length + scheduleRequests.length;
  const paymentTabLabel = isParent
    ? `Payment History (${visiblePayments.length})`
    : `Payout History (${visiblePayments.length})`;

  return (
    <View style={styles.groupCard}>
      <View style={styles.groupHeaderRow}>
        <Text style={styles.groupHeaderTitle}>Records & History</Text>
        <Text style={styles.countChip}>{`${totalCount}`}</Text>
      </View>

      <View style={styles.innerTabBar}>
        <Pressable
          style={[styles.innerTabBtn, activeTab === 'payments' && styles.innerTabBtnActive]}
          onPress={() => setActiveTab('payments')}
        >
          <Text style={[styles.innerTabText, activeTab === 'payments' && styles.innerTabTextActive]}>
            {paymentTabLabel}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.innerTabBtn, activeTab === 'logs' && styles.innerTabBtnActive]}
          onPress={() => setActiveTab('logs')}
        >
          <Text style={[styles.innerTabText, activeTab === 'logs' && styles.innerTabTextActive]}>
            {`Log History (${scheduleRequests.length})`}
          </Text>
        </Pressable>
      </View>

      <View style={styles.dropdownBody}>
        {activeTab === 'payments'
          ? (
              <View style={{ gap: 8, paddingTop: 6 }}>
                <TextInput
                  style={styles.searchInput}
                  placeholder={isParent ? 'Search receipt #, amount, date...' : 'Search payout #, date, note...'}
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {filterOptions.map(opt => (
                    <Pressable
                      key={opt.key}
                      style={[styles.filterPill, payFilter === opt.key && styles.filterPillActive]}
                      onPress={() => setPayFilter(opt.key)}
                    >
                      <Text style={[styles.filterPillText, payFilter === opt.key && styles.filterPillTextActive]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>

                {filteredPayments.length === 0
                  ? (
                      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
                        <Text style={styles.emptyText}>
                          {visiblePayments.length === 0
                            ? (isParent
                                ? 'No payment history yet.'
                                : 'No payouts released yet. Your payout will appear here once Wellfind releases it after the cycle ends.')
                            : 'No matching records found.'}
                        </Text>
                        {visiblePayments.length > 0 && (searchQuery || payFilter !== 'all')
                          ? (
                              <Pressable
                                onPress={() => {
                                  setSearchQuery('');
                                  setPayFilter('all');
                                }}
                              >
                                <Text style={styles.clearFilterLink}>Clear filters</Text>
                              </Pressable>
                            )
                          : null}
                      </View>
                    )
                  : filteredPayments.slice(0, 8).map((p) => {
                      const needsMyConfirm = isParent ? !p.parentConfirmed : !p.teacherConfirmed;
                      const dateLabel = fmtDateDMY(p.paidAt) || fmtMonthLabel(p.monthKey);
                      return (
                        <View key={p.id} style={styles.listRow}>
                          <View style={{ flex: 1, gap: 2 }}>
                            <View style={styles.receiptTopLine}>
                              <Text style={styles.itemTitle}>{`₹${p.amountPaid.toLocaleString('en-IN')}`}</Text>
                              <View style={styles.methodTag}>
                                <Text style={styles.methodTagText}>{p.paymentMethod.toUpperCase()}</Text>
                              </View>
                            </View>
                            <Text style={styles.metaText} numberOfLines={1}>
                              {`${dateLabel} · #${p.receiptNumber}`}
                            </Text>
                          </View>
                          {needsMyConfirm
                            ? (
                                <Pressable style={styles.confirmBtn} onPress={() => onConfirmReceipt(p.id)}>
                                  <Text style={styles.confirmText}>Confirm</Text>
                                </Pressable>
                              )
                            : (
                                <View style={styles.verifiedPill}>
                                  <Text style={styles.verifiedText}>
                                    {p.parentConfirmed && p.teacherConfirmed ? 'Verified ✓' : 'Synced ✓'}
                                  </Text>
                                </View>
                              )}
                        </View>
                      );
                    })}
              </View>
            )
          : (
              scheduleRequests.length === 0
                ? <Text style={styles.emptyText}>No leave or extra class logs yet.</Text>
                : scheduleRequests.slice(0, 8).map(r => (
                    <View key={r.id} style={styles.listRow}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.itemTitle}>
                          {`${r.requestType.replace('_', ' ').toUpperCase()} · ${fmtDateDMY(r.requestedDate)}`}
                        </Text>
                        <Text style={styles.metaText}>{r.reason}</Text>
                      </View>
                      <View style={styles.statusChipSmall}>
                        <Text style={styles.statusChipSmallText}>{r.status.toUpperCase()}</Text>
                      </View>
                    </View>
                  ))
            )}
      </View>
    </View>
  );
}

function MonthlyReportPreviewCard({ data }: { data: SmartTrackingOverview }) {
  const router = useRouter();
  const monthLabel = fmtMonthLabel(data.monthKey);
  const attPct = data.feeLedger.attendancePercent || 0;
  const sylPct = data.syllabus.summary.completionPercent || 0;
  const avgTestPct = data.tests.length > 0
    ? Math.round(data.tests.reduce((acc, t) => acc + Number(t.percentage || 0), 0) / data.tests.length)
    : 0;
  const basePath = data.role === 'parent' ? '/parent/tracking' : '/(app)/tracking';

  return (
    <View style={styles.reportShell}>
      <View style={styles.rowBetween}>
        <Text style={styles.reportHeading}>Monthly Report</Text>
        <Text style={styles.reportPeriod}>{monthLabel}</Text>
      </View>

      <View style={styles.reportSplitRow}>
        <View style={styles.reportSplitPane}>
          <SimplePieChart percent={attPct} size={62} stroke={8} label="Attendance" />
        </View>
        <View style={styles.reportSplitDivider} />
        <View style={styles.reportSplitPane}>
          <SimpleBarChart
            height={66}
            bars={[
              { label: 'Att.', value: attPct, color: '#0D9488' },
              { label: 'Syl.', value: sylPct, color: '#16A34A' },
              { label: 'Tests', value: data.tests.length > 0 ? avgTestPct : 0, color: avgTestPct < 60 && data.tests.length > 0 ? '#DC2626' : '#0F766E' },
            ]}
          />
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [styles.viewReportBtn, pressed && { opacity: 0.85 }]}
        onPress={() => router.push(`${basePath}/report/${data.tuition.id}` as any)}
      >
        <Text style={styles.viewReportBtnText}>View Full Report ›</Text>
      </Pressable>
    </View>
  );
}

function PlanCancelFooterCard({
  data,
  onReload,
}: {
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const ent = data.entitlement;
  const isTrial = ent.status === 'demo_trial';
  const bc = ent.billingCycle;
  const cw = ent.cancellationWindow;
  const canCancel = Boolean(cw?.canCancelNow);

  const handleSwitchNormal = async () => {
    if (!canCancel) {
      showMessage({
        message: cw?.message || 'Cannot cancel during an active paid cycle. Wait for the 5-day window after month end.',
        type: 'info',
        duration: 4500,
      });
      return;
    }
    try {
      const res = await updateSmartTrackingEntitlement(data.tuition.id, 'switch_mode', { targetMode: 'basic' });
      showMessage({ message: res.message, type: 'success' });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  return (
    <View style={[styles.planFooterCard, isTrial && styles.planFooterTrial]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.planFooterTitle}>
          {isTrial
            ? `Demo Trial · Day ${ent.demoTrial.daysElapsed}/${ent.demoTrial.demoDays}`
            : bc?.cycleEndDate
              ? `Active · Paid through ${fmtShortDate(bc.cycleEndDate)} · Auto-renews`
              : 'Smart Tracking Active · Auto-renews'}
        </Text>
        <Text style={styles.metaText}>
          {canCancel
            ? `5-day cancel window open (${cw?.daysLeftInWindow ?? 0}d left · until ${fmtShortDate(cw?.windowEndDate)})`
            : cw?.windowStartDate
              ? `Cancel window: ${fmtShortDate(cw.windowStartDate)} – ${fmtShortDate(cw.windowEndDate)}`
              : 'Auto-continues monthly until cancelled'}
        </Text>
      </View>
      <Pressable
        style={[styles.switchPill, !canCancel && styles.switchPillLocked]}
        onPress={() => void handleSwitchNormal()}
      >
        <Text style={[styles.switchPillText, canCancel && { color: '#0F766E' }]}>
          {canCancel ? 'Switch to Normal' : 'Cancel Locked'}
        </Text>
      </Pressable>
    </View>
  );
}

export function FeesTab({
  data,
  onReload,
  onOpenSchedule: _onOpenSchedule,
}: {
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
  onOpenSchedule?: () => void;
}) {
  const isParent = data.role === 'parent';
  const [_busy, setBusy] = React.useState(false);

  const handleConfirmReceipt = async (paymentId: number) => {
    try {
      await confirmFeeReceipt(data.tuition.id, paymentId);
      showMessage({ message: 'Receipt confirmed!', type: 'success' });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  const _handleShareReport = async () => {
    setBusy(true);
    try {
      const report = await fetchMonthlyReport(data.tuition.id, data.monthKey);
      await Share.share({ message: report.shareText });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const _handleOpenPdf = () => {
    const url = getMonthlyReportPdfUrl(data.tuition.id, data.monthKey);
    void Linking.openURL(url).catch(() => {
      showMessage({ message: 'Could not open PDF report.', type: 'danger' });
    });
  };

  return (
    <View style={styles.stack}>
      {/* 1. Top Analytics & Month Countdown Slider */}
      <AnalyticsHeroCard data={data} />

      {/* 2. Tabbed Records & History (Payment/Payout History | Log History) */}
      <RecordsTabCard
        data={data}
        isParent={isParent}
        onConfirmReceipt={id => void handleConfirmReceipt(id)}
      />

      {/* 3. Compact Monthly Report Preview (Pie + Bar Chart -> Detail Page) */}
      <MonthlyReportPreviewCard data={data} />

      {/* 4. Active Plan & Cancel Window (Very Bottom) */}
      <PlanCancelFooterCard data={data} onReload={onReload} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 11 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  heroTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  metaText: { fontSize: 11.5, color: '#64748B', lineHeight: 16 },
  pillBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  bgGreen: { backgroundColor: '#DCFCE7' },
  bgAmber: { backgroundColor: '#FEF3C7' },
  bgRed: { backgroundColor: '#FEE2E2' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpi: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  kpiGood: { backgroundColor: '#F4FBF6', borderColor: '#BBF7D0' },
  kpiPending: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  kpiDue: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  kpiVal: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  kpiLbl: { fontSize: 10, color: '#64748B', fontWeight: '600' },
  sliderBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 7,
  },
  sliderTodayText: { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },
  sliderLeftText: { fontSize: 11.5, fontWeight: '800', color: '#0F766E' },
  sliderTrack: {
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderFill: { height: 7, backgroundColor: '#0D9488', borderRadius: 999 },
  sliderThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    borderColor: '#0D9488',
    marginLeft: -7,
  },
  sliderEdgeLbl: { fontSize: 10, fontWeight: '600', color: '#64748B' },
  timingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timingIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timingTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  calLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  calLinkText: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  groupHeaderTitle: { fontSize: 12, fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.4 },
  innerTabBar: {
    flexDirection: 'row',
    gap: 6,
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
  },
  innerTabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerTabBtnActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
  },
  innerTabText: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  innerTabTextActive: { color: '#0F766E', fontWeight: '800' },
  searchInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    fontSize: 12.5,
    color: '#0F172A',
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  filterPillText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  filterPillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  clearFilterLink: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  visualReportCard: {
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  reportHeading: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  reportPeriod: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  reportStudentLine: { fontSize: 12.5, color: '#64748B', marginTop: -6 },
  reportDivider: { height: 1, backgroundColor: '#F1F5F9' },
  metricList: { gap: 11 },
  metricItem: { gap: 5 },
  metricLabel: { fontSize: 12.5, fontWeight: '500', color: '#334155' },
  metricRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricMeta: { fontSize: 11.5, color: '#94A3B8', fontWeight: '400' },
  metricPct: { fontSize: 12.5, fontWeight: '700', color: '#0F172A', minWidth: 34, textAlign: 'right' },
  slimTrack: { height: 4, backgroundColor: '#F1F5F9', borderRadius: 999, overflow: 'hidden' },
  slimFill: { height: 4, backgroundColor: '#0D9488', borderRadius: 999 },
  reportFooterText: { fontSize: 10.5, color: '#94A3B8', fontWeight: '400' },
  countChip: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0F766E',
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  dropdownHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dropdownLeft: { flex: 1, gap: 1 },
  dropdownTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  dropdownMeta: { fontSize: 11, color: '#64748B', fontWeight: '500' },
  chevronPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronPillOpen: { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' },
  dropdownBody: { paddingHorizontal: 14, paddingBottom: 10, backgroundColor: '#FFFFFF' },
  groupDivider: { height: 1, backgroundColor: '#F1F5F9' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
  },
  receiptTopLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  itemTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  methodTag: { backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  methodTagText: { fontSize: 9.5, fontWeight: '700', color: '#475569' },
  statusChipSmall: { backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  statusChipSmallText: { fontSize: 9.5, fontWeight: '700', color: '#475569' },
  confirmBtn: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  confirmText: { fontSize: 11, fontWeight: '800', color: '#15803D' },
  verifiedPill: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedText: { fontSize: 10.5, fontWeight: '700', color: '#0F766E' },
  emptyText: { fontSize: 12, color: '#64748B', paddingVertical: 8, textAlign: 'center' },
  reportShell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    gap: 12,
  },
  reportSplitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  reportSplitPane: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reportSplitDivider: { width: 1, height: 64, backgroundColor: '#E2E8F0' },
  viewReportBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewReportBtnText: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  reportActions: { flexDirection: 'row', gap: 9 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  shareBtn: {
    flex: 1.35,
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  pdfBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfBtnText: { color: '#0F172A', fontSize: 13, fontWeight: '600' },
  planFooterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  planFooterTrial: { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' },
  planFooterTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  switchPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#5EEAD4',
  },
  switchPillLocked: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
  switchPillText: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
});
