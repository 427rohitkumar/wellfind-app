import type ViewShotType from 'react-native-view-shot';
import type { SmartTrackingOverview } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';

import { ArrowLeft } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import {
  fetchMonthlyReport,
  fetchSmartTrackingOverview,
  getMonthlyReportPdfUrl,
} from './api';

function loadViewShot(): (typeof ViewShotType) | null {
  try {
    // eslint-disable-next-line ts/no-require-imports
    const mod = require('react-native-view-shot');
    return (mod?.default ?? mod) as typeof ViewShotType;
  }
  catch {
    return null;
  }
}

function loadRNShare(): { open: (opts: Record<string, unknown>) => Promise<unknown> } | null {
  try {
    // eslint-disable-next-line ts/no-require-imports
    const mod = require('react-native-share');
    return (mod?.default ?? mod) ?? null;
  }
  catch {
    return null;
  }
}

function loadExpoSharing(): { isAvailableAsync: () => Promise<boolean>; shareAsync: (uri: string, opts?: Record<string, unknown>) => Promise<void> } | null {
  try {
    // eslint-disable-next-line ts/no-require-imports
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

function fmtDateDMY(iso?: string | null): string {
  if (!iso)
    return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m)
    return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()))
    return '';
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
}

export function SimplePieChart({
  percent,
  size = 64,
  stroke = 9,
  color = '#0D9488',
  label,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c * (1 - clamped / 100);

  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke="#E2E8F0" strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <Text style={styles.pieCenterText}>{`${clamped}%`}</Text>
      </View>
      {label ? <Text style={styles.chartCaption}>{label}</Text> : null}
    </View>
  );
}

export function SimpleBarChart({
  bars,
  height = 68,
}: {
  bars: { label: string; value: number; color: string }[];
  height?: number;
}) {
  const width = 128;
  const barW = 24;
  const gap = (width - barW * bars.length) / (bars.length + 1);
  const maxBarH = height - 20;

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={width} height={height}>
        {bars.map((b, i) => {
          const v = Math.max(0, Math.min(100, Math.round(b.value)));
          const h = Math.max(4, (v / 100) * maxBarH);
          const x = gap + i * (barW + gap);
          const y = maxBarH - h + 2;
          return (
            <React.Fragment key={b.label}>
              <Rect x={x} y={2} width={barW} height={maxBarH} rx={5} fill="#F1F5F9" />
              <Rect x={x} y={y} width={barW} height={h} rx={5} fill={b.color} />
              <SvgText
                x={x + barW / 2}
                y={height - 3}
                fontSize="10"
                fontWeight="600"
                fill="#64748B"
                textAnchor="middle"
              >
                {b.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

export function MonthlyReportDetailScreen({ demoRequestId }: { demoRequestId: number }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const shotRef = React.useRef<ViewShotType | null>(null);
  const ViewShotComp = React.useMemo(() => loadViewShot(), []);

  const [data, setData] = React.useState<SmartTrackingOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      setData(await fetchSmartTrackingOverview(demoRequestId));
    }
    finally {
      setLoading(false);
    }
  }, [demoRequestId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const basePath = data?.role === 'parent' ? '/parent/tracking' : '/(app)/tracking';
  const personName = data ? (data.role === 'parent' ? data.tuition.teacherName : data.tuition.studentName) : 'Student';

  const handleBack = React.useCallback(() => {
    router.replace(`${basePath}/${demoRequestId}?tab=fees` as any);
  }, [router, basePath, demoRequestId]);

  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [handleBack]);

  const handleShareWhatsApp = async () => {
    if (!data)
      return;
    const monthLabel = fmtMonthLabel(data.monthKey);
    const reportTitle = `This is ${data.tuition.studentName} ${monthLabel} Report`;
    setBusy(true);
    try {
      let pngUri: string | null = null;
      if (ViewShotComp) {
        try {
          const captured = await shotRef.current?.capture?.();
          if (typeof captured === 'string' && captured.length > 0)
            pngUri = captured;
        }
        catch {
          pngUri = null;
        }
      }

      if (pngUri) {
        const fileUrl = pngUri.startsWith('file://') ? pngUri : `file://${pngUri}`;
        const rnShare = loadRNShare();
        if (rnShare) {
          try {
            await rnShare.open({
              title: reportTitle,
              message: reportTitle,
              url: fileUrl,
              type: 'image/png',
              failOnCancel: false,
            });
            return;
          }
          catch {
            // Fall through below.
          }
        }
        const expoSharing = loadExpoSharing();
        if (expoSharing) {
          try {
            if (await expoSharing.isAvailableAsync()) {
              await expoSharing.shareAsync(fileUrl, {
                mimeType: 'image/png',
                dialogTitle: reportTitle,
                UTI: 'public.png',
              });
              return;
            }
          }
          catch {
            // Fall through below.
          }
        }
      }

      const report = await fetchMonthlyReport(data.tuition.id, data.monthKey);
      await Share.share({ message: `${reportTitle}\n\n${report.shareText}` });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const handleOpenPdf = () => {
    if (!data)
      return;
    const url = getMonthlyReportPdfUrl(data.tuition.id, data.monthKey);
    void Linking.openURL(url).catch(() => {
      showMessage({ message: 'Could not open PDF report.', type: 'danger' });
    });
  };

  const attPct = data?.feeLedger.attendancePercent || 0;
  const sylPct = data?.syllabus.summary.completionPercent || 0;
  const avgTestPct = data && data.tests.length > 0
    ? Math.round(data.tests.reduce((acc, t) => acc + Number(t.percentage || 0), 0) / data.tests.length)
    : 0;
  const monthLabel = data ? fmtMonthLabel(data.monthKey) : '';

  const reportCanvas = data
    ? (
        <View collapsable={false} style={styles.reportCanvas}>
          {/* Header */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardHeading}>Monthly Report</Text>
              <Text style={styles.periodText}>{monthLabel}</Text>
            </View>
            <Text style={styles.subLine}>
              {`${data.tuition.studentName} · ${data.tuition.studentClass} · ${data.tuition.subject}`}
            </Text>

            <View style={styles.divider} />

            {/* Visual Charts Split */}
            <View style={styles.chartsSplitRow}>
              <View style={styles.chartPane}>
                <SimplePieChart percent={attPct} size={74} stroke={9} label="Attendance" />
              </View>
              <View style={styles.chartDivider} />
              <View style={styles.chartPane}>
                <SimpleBarChart
                  height={76}
                  bars={[
                    { label: 'Att.', value: attPct, color: '#0D9488' },
                    { label: 'Syl.', value: sylPct, color: '#16A34A' },
                    { label: 'Tests', value: data.tests.length > 0 ? avgTestPct : 0, color: avgTestPct < 60 && data.tests.length > 0 ? '#DC2626' : '#0F766E' },
                  ]}
                />
                <Text style={styles.chartCaption}>Overview</Text>
              </View>
            </View>
          </View>

          {/* Attendance Breakdown */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Attendance</Text>
            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{data.feeLedger.confirmedClasses}</Text>
                <Text style={styles.kpiLbl}>Completed</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{data.feeLedger.expectedClasses}</Text>
                <Text style={styles.kpiLbl}>Scheduled</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{`${attPct}%`}</Text>
                <Text style={styles.kpiLbl}>Rate</Text>
              </View>
            </View>
            {data.sessions.slice(0, 5).map(s => (
              <View key={s.id} style={styles.listRow}>
                <Text style={styles.rowTitle}>{fmtDateDMY(s.sessionDate)}</Text>
                <Text style={styles.rowMeta}>{s.durationMinutes ? `${s.durationMinutes} min` : s.status}</Text>
              </View>
            ))}
          </View>

          {/* Syllabus Progress */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Syllabus</Text>
              <Text style={styles.periodText}>{`${sylPct}%`}</Text>
            </View>
            <View style={styles.kpiRow}>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{data.syllabus.summary.completed}</Text>
                <Text style={styles.kpiLbl}>Done</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{data.syllabus.summary.inProgress}</Text>
                <Text style={styles.kpiLbl}>Doing</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiVal}>{data.syllabus.summary.total}</Text>
                <Text style={styles.kpiLbl}>Total</Text>
              </View>
            </View>
          </View>

          {/* Tests & Scores */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Tests & Scores</Text>
              <Text style={[styles.periodText, data.tests.length > 0 && avgTestPct < 60 && { color: '#DC2626' }]}>
                {data.tests.length > 0 ? `Avg ${avgTestPct}%` : 'No tests'}
              </Text>
            </View>
            {data.tests.length === 0
              ? <Text style={styles.rowMeta}>No tests recorded this month.</Text>
              : data.tests.map(t => (
                  <View key={t.id} style={styles.listRow}>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={styles.rowTitle}>{t.title}</Text>
                      <Text style={styles.rowMeta}>{`${t.subject} · ${fmtDateDMY(t.testDate)}`}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 1 }}>
                      <Text style={[styles.scoreVal, t.isWeakTopic && { color: '#DC2626' }]}>
                        {`${t.marksObtained}/${t.maxMarks} (${t.percentage}%)`}
                      </Text>
                      <Text style={styles.rowMeta}>{`Grade ${t.grade}`}</Text>
                    </View>
                  </View>
                ))}
          </View>

          {data.weakTopics.length > 0
            ? (
                <View style={styles.weakCard}>
                  <Text style={styles.weakTitle}>Revision Focus</Text>
                  {data.weakTopics.slice(0, 5).map(w => (
                    <Text key={w.testId} style={styles.weakText}>{`• ${w.chapterTitle} (${w.subject}) — ${w.percentage}%`}</Text>
                  ))}
                </View>
              )
            : null}

          <Text style={styles.footerMark}>{`Wellfind Academic · Generated ${fmtDateDMY(data.todayKey)}`}</Text>
        </View>
      )
    : null;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Monthly Report"
        subtitle={`${personName} · ${monthLabel || 'Complete Report'}`}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          void load().finally(() => setRefreshing(false));
        }}
        bottomInset={insets.bottom + 100}
      >
        <View style={styles.breadcrumbRow}>
          <Pressable style={styles.backPill} onPress={handleBack}>
            <ArrowLeft width={14} height={14} color="#0F766E" />
            <Text style={styles.backPillText}>{personName}</Text>
          </Pressable>
          <Text style={styles.crumbSlash}>/</Text>
          <Text style={styles.crumbMuted}>Fees & Plan</Text>
          <Text style={styles.crumbSlash}>/</Text>
          <Text style={styles.crumbCurrent}>Report</Text>
        </View>

        {loading || !data
          ? <ActivityIndicator size="large" color="#0D9488" style={{ marginTop: 32 }} />
          : ViewShotComp
            ? (
                <ViewShotComp ref={shotRef} options={{ format: 'png', quality: 1, result: 'tmpfile' }}>
                  {reportCanvas}
                </ViewShotComp>
              )
            : reportCanvas}
      </Screen>

      {!loading && data
        ? (
            <View style={[styles.stickyShareBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              <Pressable
                style={({ pressed }) => [styles.waBtn, (pressed || busy) && { opacity: 0.82 }]}
                disabled={busy}
                onPress={() => void handleShareWhatsApp()}
              >
                <Text style={styles.waBtnText} numberOfLines={1}>
                  {busy ? 'Sharing...' : 'Share on WhatsApp'}
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.pdfBtn, pressed && { opacity: 0.82 }]}
                onPress={handleOpenPdf}
              >
                <Text style={styles.pdfBtnText} numberOfLines={1}>View PDF</Text>
              </Pressable>
            </View>
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  breadcrumbRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, flexWrap: 'wrap' },
  backPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#CCFBF1', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  backPillText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  crumbSlash: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },
  crumbMuted: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  crumbCurrent: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  reportCanvas: { gap: 11, backgroundColor: '#F8FAFC', paddingBottom: 6 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardHeading: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  periodText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  subLine: { fontSize: 12.5, color: '#64748B', marginTop: -4 },
  divider: { height: 1, backgroundColor: '#F1F5F9' },
  chartsSplitRow: { flexDirection: 'row', alignItems: 'center' },
  chartPane: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  chartDivider: { width: 1, height: 74, backgroundColor: '#E2E8F0' },
  pieCenterText: { position: 'absolute', fontSize: 13, fontWeight: '800', color: '#0F172A' },
  chartCaption: { fontSize: 10.5, fontWeight: '600', color: '#64748B' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 11, paddingVertical: 9, alignItems: 'center', gap: 1, borderWidth: 1, borderColor: '#F1F5F9' },
  kpiVal: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  kpiLbl: { fontSize: 10, color: '#64748B', fontWeight: '500' },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 8 },
  rowTitle: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  rowMeta: { fontSize: 11.5, color: '#64748B' },
  scoreVal: { fontSize: 12.5, fontWeight: '700', color: '#0F766E' },
  weakCard: { backgroundColor: '#FEF2F2', borderRadius: 14, padding: 13, borderWidth: 1, borderColor: '#FECACA', gap: 4 },
  weakTitle: { fontSize: 12.5, fontWeight: '700', color: '#B91C1C' },
  weakText: { fontSize: 12, color: '#7F1D1D' },
  footerMark: { fontSize: 10.5, color: '#94A3B8', textAlign: 'center', paddingTop: 4 },
  stickyShareBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  waBtn: { flex: 1.35, backgroundColor: '#16A34A', borderRadius: 11, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  waBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  pdfBtn: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 11, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  pdfBtnText: { color: '#0F172A', fontSize: 13.5, fontWeight: '700' },
});
