import type { SmartTrackingOverview } from './api';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { fetchSmartTrackingOverview, updateSmartTrackingEntitlement } from './api';
import { BasePlanDetailView } from './base-plan-detail-view';
import { FeesTab } from './fees-tab';
import { ParentBasePlanView } from './parent-base-plan-view';
import { ProgressTab } from './progress-tab';
import { TodayTab } from './today-tab';
import { SmartTrackingGateCard } from './upgrade-gate-card';

type TabKey = 'today' | 'progress' | 'fees';

function EntitlementStrip({
  demoRequestId,
  data,
  onReload,
}: {
  demoRequestId: number;
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const ent = data.entitlement;
  const isTrial = ent.status === 'demo_trial';
  const cw = ent.cancellationWindow;
  const canCancel = cw ? cw.canCancelNow : false;
  const fmt = (iso?: string | null) => {
    if (!iso)
      return '';
    const d = new Date(`${iso}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  };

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
      const res = await updateSmartTrackingEntitlement(demoRequestId, 'switch_mode', { targetMode: 'basic' });
      showMessage({ message: res.message, type: 'success' });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  return (
    <View style={[styles.entitlementStrip, isTrial && { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.entitlementText, isTrial && { color: '#B45309' }]}>
          {isTrial
            ? `Free Demo · Day ${ent.demoTrial.daysElapsed} of ${ent.demoTrial.demoDays} (ends ${ent.demoTrial.demoEndDate})`
            : ent.billingCycle?.cycleEndDate
              ? `Active · Paid through ${fmt(ent.billingCycle.cycleEndDate)} · Auto-renews`
              : 'Smart Tracking Active · Auto-renews'}
        </Text>
        {!isTrial && cw
          ? (
              <Text style={styles.entitlementSub}>
                {canCancel
                  ? `5-day cancel window open (${cw.daysLeftInWindow}d left · until ${fmt(cw.windowEndDate)})`
                  : cw.windowStartDate
                    ? `Cancel window: ${fmt(cw.windowStartDate)} – ${fmt(cw.windowEndDate)} (after cycle ends)`
                    : 'Auto-continues monthly until cancelled'}
              </Text>
            )
          : null}
      </View>
      <Pressable
        style={[styles.switchPill, !canCancel && styles.switchPillLocked]}
        onPress={() => void handleSwitchNormal()}
      >
        <Text style={[styles.entitlementPause, canCancel && { color: '#0F766E' }]}>
          {canCancel ? 'Switch to Normal' : 'Cancel Locked'}
        </Text>
      </Pressable>
    </View>
  );
}

function PageBackPill({
  parentLabel,
  currentLabel,
  onPress,
}: {
  parentLabel: string;
  currentLabel: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.breadcrumbRow}>
      <Pressable
        style={({ pressed }) => [styles.pageBackRow, pressed && { opacity: 0.7 }]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Back to ${parentLabel}`}
      >
        <ArrowLeft width={15} height={15} color="#0F766E" />
        <Text style={styles.pageBackText}>{parentLabel}</Text>
      </Pressable>
      <Text style={styles.breadcrumbSlash}>/</Text>
      <Text style={styles.breadcrumbCurrent} numberOfLines={1}>{currentLabel}</Text>
    </View>
  );
}

function PendingSmartPaymentStrip({
  demoRequestId,
  data,
  onReload,
}: {
  demoRequestId: number;
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const [busy, setBusy] = React.useState(false);
  const ent = data.entitlement;
  const p = ent.proration;
  const totalPayable = p.isProrated ? ent.baseMonthlyFee + p.proratedAddonFee : (ent.finalMonthlyFee || 0);

  const run = async (action: 'request_upgrade' | 'switch_mode') => {
    setBusy(true);
    try {
      const res = await updateSmartTrackingEntitlement(
        demoRequestId,
        action,
        action === 'switch_mode' ? { targetMode: 'basic' } : undefined,
      );
      showMessage({ message: res.message, type: 'success' });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.pendingStrip}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.pendingStripBadge}>SMART TRACKING · PAYMENT PENDING</Text>
        <Text style={styles.pendingStripText}>
          {`Normal study continues until parent completes ₹${totalPayable.toLocaleString('en-IN')} advance payment via Wellfind.`}
        </Text>
      </View>
      <View style={styles.pendingStripActions}>
        <Pressable
          style={[styles.pendingBtnPrimary, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={() => void run('request_upgrade')}
        >
          <Text style={styles.pendingBtnPrimaryText}>Remind</Text>
        </Pressable>
        <Pressable
          style={[styles.pendingBtnGhost, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={() => void run('switch_mode')}
        >
          <Text style={styles.pendingBtnGhostText}>Keep Normal</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SmartTabBar({ tab, onChange }: { tab: TabKey; onChange: (next: TabKey) => void }) {
  return (
    <View style={styles.tabBar}>
      {([
        { key: 'today', label: 'Today' },
        { key: 'progress', label: 'Progress' },
        { key: 'fees', label: 'Fees & Plan' },
      ] as const).map(item => (
        <Pressable
          key={item.key}
          style={[styles.tabPill, tab === item.key && styles.tabPillActive]}
          onPress={() => onChange(item.key)}
        >
          <Text style={[styles.tabText, tab === item.key && styles.tabTextActive]}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function useSmartTrackingOverview(demoRequestId: number) {
  const [data, setData] = React.useState<SmartTrackingOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      setError(null);
      setData(await fetchSmartTrackingOverview(demoRequestId));
    }
    catch (err) {
      setError(getErrorMessage(err));
    }
    finally {
      setLoading(false);
    }
  }, [demoRequestId]);

  const loadSilent = React.useCallback(async () => {
    try {
      setData(await fetchSmartTrackingOverview(demoRequestId));
    }
    catch {
      // Keep current view intact on transient background poll failures.
    }
  }, [demoRequestId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    React.useCallback(() => {
      const timer = setInterval(() => {
        if (AppState.currentState === 'active')
          void loadSilent();
      }, 8_000);
      return () => clearInterval(timer);
    }, [loadSilent]),
  );

  return { data, loading, refreshing, setRefreshing, error, load, setLoading };
}

export function SmartTrackingScreen({ demoRequestId }: { demoRequestId: number }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const insets = useSafeAreaInsets();
  const initialTab: TabKey = params.tab === 'progress' || params.tab === 'fees' ? params.tab : 'today';
  const [tab, setTab] = React.useState<TabKey>(initialTab);
  React.useEffect(() => {
    if (params.tab === 'progress' || params.tab === 'fees' || params.tab === 'today')
      setTab(params.tab);
  }, [params.tab]);
  const { data, loading, refreshing, setRefreshing, error, load, setLoading } = useSmartTrackingOverview(demoRequestId);

  const isSmartUnlocked = Boolean(data?.entitlement?.enabled);
  const isPaymentPending = Boolean(
    data && !isSmartUnlocked && data.entitlement?.trackingMode === 'smart',
  );
  const isTeacherNormal = Boolean(data && !isSmartUnlocked && data.role !== 'parent');
  const isParentNormal = Boolean(data && !isSmartUnlocked && data.role === 'parent');

  const title = !isSmartUnlocked
    ? (data?.role === 'parent' ? 'Tuition Details' : 'Student Details')
    : 'Smart Tracking';
  const subtitle = !isSmartUnlocked
    ? (isPaymentPending ? 'Base Plan · Smart Payment Pending' : 'Base Plan · Direct Payment')
    : (data
        ? [data.tuition.subject, data.tuition.studentClass, data.tuition.board].filter(Boolean).join(' · ')
        : 'Daily attendance, syllabus, tests & fee ledger');

  const handleRetry = () => {
    setLoading(true);
    void load();
  };

  const handleBack = React.useCallback(() => {
    if (data?.role === 'parent') {
      router.replace('/parent/tutor' as any);
      return;
    }
    router.replace('/(app)/students' as any);
  }, [data?.role, router]);

  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [handleBack]);

  return (
    <Screen
      title={title}
      subtitle={subtitle}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }}
      bottomInset={insets.bottom + 76}
    >
      <PageBackPill
        parentLabel={data?.role === 'parent' ? 'My Tutors' : 'Students'}
        currentLabel={
          data
            ? (data.role === 'parent' ? data.tuition.teacherName : data.tuition.studentName)
            : title
        }
        onPress={handleBack}
      />

      {data?.entitlement?.enabled ? <SmartTabBar tab={tab} onChange={setTab} /> : null}

      {loading
        ? <ActivityIndicator size="large" color="#0D9488" style={{ marginTop: 32 }} />
        : error || !data
          ? (
              <View style={styles.errorCard}>
                <Text style={styles.errorTitle}>Unable to load Student Details</Text>
                <Text style={styles.errorText}>{error || 'No tuition data found.'}</Text>
                <Pressable style={styles.retryBtn} onPress={handleRetry}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              </View>
            )
          : isTeacherNormal
            ? (
                <View style={{ gap: 10 }}>
                  {isPaymentPending ? <PendingSmartPaymentStrip demoRequestId={demoRequestId} data={data} onReload={load} /> : null}
                  <BasePlanDetailView demoRequestId={demoRequestId} data={data} onReload={load} />
                </View>
              )
            : isParentNormal
              ? (isPaymentPending
                  ? <SmartTrackingGateCard demoRequestId={demoRequestId} role={data.role} entitlement={data.entitlement} onUpdated={load} />
                  : <ParentBasePlanView demoRequestId={demoRequestId} data={data} onReload={load} />)
              : tab === 'today'
                ? <TodayTab data={data} onReload={load} />
                : tab === 'progress'
                  ? <ProgressTab data={data} onReload={load} />
                  : <FeesTab data={data} onReload={load} onOpenSchedule={() => setTab('today')} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 10,
  },
  pageBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    flexShrink: 0,
  },
  pageBackText: { fontSize: 12.5, fontWeight: '700', color: '#0F766E' },
  breadcrumbSlash: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  breadcrumbCurrent: { fontSize: 12.5, fontWeight: '700', color: '#0F172A', flexShrink: 1 },
  tabBar: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 4, gap: 4, marginBottom: 6 },
  tabPill: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabPillActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  tabText: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: '#0F766E', fontWeight: '800' },
  errorCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#FECACA', gap: 8, alignItems: 'center' },
  errorTitle: { fontSize: 15, fontWeight: '800', color: '#B91C1C' },
  errorText: { fontSize: 12.5, color: '#64748B', textAlign: 'center' },
  retryBtn: { marginTop: 4, backgroundColor: '#0D9488', paddingHorizontal: 18, paddingVertical: 9, borderRadius: 9 },
  retryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  entitlementStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 8,
  },
  entitlementText: { fontSize: 11.5, fontWeight: '800', color: '#0F766E' },
  entitlementSub: { fontSize: 10.5, fontWeight: '500', color: '#475569' },
  switchPill: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#5EEAD4', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  switchPillLocked: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
  entitlementPause: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  pendingStrip: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 13,
    gap: 10,
  },
  pendingStripBadge: { fontSize: 10, fontWeight: '800', color: '#B45309', letterSpacing: 0.4 },
  pendingStripText: { fontSize: 12.5, lineHeight: 17.5, color: '#78350F', fontWeight: '500' },
  pendingStripActions: { flexDirection: 'row', gap: 8 },
  pendingBtnPrimary: {
    flex: 1,
    backgroundColor: '#0F766E',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  pendingBtnPrimaryText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  pendingBtnGhost: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  pendingBtnGhostText: { color: '#92400E', fontSize: 12.5, fontWeight: '700' },
});
