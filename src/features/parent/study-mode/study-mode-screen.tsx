import type { SmartTrackingOverview, SyllabusItem } from '@/features/smart-tracking/api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fetchParentDemoRequests } from '@/features/parent/map/api';
import { fetchSmartTrackingOverview, toggleMutualSyllabusCheck } from '@/features/smart-tracking/api';
import { AreaLeaderboardCard } from '@/features/smart-tracking/area-leaderboard-card';
import { ChapterContentModal } from '@/features/smart-tracking/chapter-content-modal';
import { PracticeQuizzesCard } from '@/features/smart-tracking/chapter-quiz-modal';
import { isValidHttpsMeetingUrl, VideoIcon } from '@/features/smart-tracking/online-class-card';
import { getErrorMessage } from '@/lib/api/client';
import { LockIcon, PinUnlockModal } from './study-mode-entry-card';
import {
  finishActiveStudySession,
  getActiveStudySession,
} from './study-mode-store';

function fmtClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function StudyModeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ demoRequestId?: string }>();
  const [demoRequestId, setDemoRequestId] = React.useState<number | null>(() => {
    const parsed = Number(params.demoRequestId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  });
  const [overview, setOverview] = React.useState<SmartTrackingOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [exitOpen, setExitOpen] = React.useState(false);
  const [readingTarget, setReadingTarget] = React.useState<{ subject: string; chapterTitle: string } | null>(null);

  const activeMeta = React.useMemo(() => getActiveStudySession(), []);
  const startedAtRef = React.useRef<number>(activeMeta?.startedAt || Date.now());
  const targetMin = activeMeta?.targetMin ?? null;

  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const leftAppCountRef = React.useRef(0);
  const awaySecondsRef = React.useRef(0);
  const backgroundedAtRef = React.useRef<number | null>(null);
  const [distractionCount, setDistractionCount] = React.useState(0);

  // Live 1s timer tick
  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Anti-distraction AppState focus tracking
  React.useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        if (backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
          leftAppCountRef.current += 1;
          setDistractionCount(leftAppCountRef.current);
        }
      }
      else if (state === 'active' && backgroundedAtRef.current !== null) {
        awaySecondsRef.current += Math.max(0, Math.round((Date.now() - backgroundedAtRef.current) / 1000));
        backgroundedAtRef.current = null;
      }
    });
    return () => {
      sub.remove();
    };
  }, []);

  // Block Android hardware Back button — always require Parent PIN
  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setExitOpen(true);
      return true;
    });
    return () => {
      sub.remove();
    };
  }, []);

  const loadData = React.useCallback(async (idOverride?: number | null) => {
    setLoading(true);
    try {
      let targetId = idOverride ?? demoRequestId ?? activeMeta?.demoRequestId ?? null;
      if (!targetId) {
        const reqs = await fetchParentDemoRequests().catch(() => []);
        const confirmed = reqs.find(r => r.bookingStatus === 'confirmed') ?? reqs.find(r => r.status === 'accepted');
        targetId = confirmed ? Number(confirmed.id) : null;
        setDemoRequestId(targetId);
      }
      if (targetId) {
        const res = await fetchSmartTrackingOverview(targetId);
        setOverview(res);
      }
    }
    catch {
      setOverview(null);
    }
    finally {
      setLoading(false);
    }
  }, [activeMeta?.demoRequestId, demoRequestId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const elapsedSec = Math.max(0, Math.floor((nowMs - startedAtRef.current) / 1000));
  const focusedMin = Math.max(0, Math.floor(elapsedSec / 60));
  const remainingSec = targetMin ? Math.max(0, targetMin * 60 - elapsedSec) : null;
  const timerDone = remainingSec !== null && remainingSec === 0;

  const activeMeetingLink = overview?.todaySession?.meetingLink
    || overview?.activeSession?.meetingLink
    || overview?.tuition.defaultMeetingLink
    || null;
  const hasMeetingLink = Boolean(activeMeetingLink && isValidHttpsMeetingUrl(activeMeetingLink));

  const handleToggleChapter = async (item: SyllabusItem) => {
    if (!demoRequestId)
      return;
    try {
      await toggleMutualSyllabusCheck(demoRequestId, item.id, {
        studentChecked: !item.studentChecked,
      });
      await loadData(demoRequestId);
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  const handleUnlockedExit = async () => {
    setExitOpen(false);
    await finishActiveStudySession({
      durationMin: focusedMin,
      targetMin,
      completedAt: new Date().toISOString(),
      leftAppCount: leftAppCountRef.current,
      awaySeconds: awaySecondsRef.current,
    });
    if (router.canGoBack())
      router.back();
    else
      router.replace('/parent/profile');
  };

  const syllabusItems = overview?.syllabus?.items ?? [];
  const tests = overview?.tests ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" backgroundColor="#0F766E" />

      {/* Top Distraction-Free Study Bar */}
      <View style={styles.topBar}>
        <View style={styles.timerBox}>
          <Text style={styles.timerLabel}>
            {targetMin ? (timerDone ? 'TIMER DONE' : 'TIME LEFT') : 'FOCUS TIME'}
          </Text>
          <Text style={[styles.timerDigits, timerDone && { color: '#FDE68A' }]}>
            {remainingSec !== null ? fmtClock(remainingSec) : fmtClock(elapsedSec)}
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.exitBtn, pressed && { opacity: 0.85 }]}
          onPress={() => setExitOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Exit Study Mode"
        >
          <LockIcon color="#0F766E" size={14} />
          <Text style={styles.exitBtnText}>Exit</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Focus Streak Badge */}
        <View style={styles.streakCard}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.streakEyebrow}>STUDY MODE ACTIVE</Text>
            <Text style={styles.streakTitle}>{`${focusedMin} min focused today`}</Text>
            <Text style={styles.streakSub}>
              {distractionCount === 0
                ? 'Awesome focus! Zero app switches.'
                : `Left app ${distractionCount} ${distractionCount === 1 ? 'time' : 'times'} during session`}
            </Text>
          </View>
          <View style={styles.streakBadge}>
            <Text style={styles.streakNum}>{`${focusedMin}m`}</Text>
          </View>
        </View>

        {loading
          ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color="#338A84" />
                <Text style={styles.muted}>Loading your study board...</Text>
              </View>
            )
          : (
              <>
                {/* 1. Online Join Button */}
                {hasMeetingLink
                  ? (
                      <View style={styles.joinCard}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.cardTitle}>Today&apos;s Live Class</Text>
                          <Text style={styles.cardSub}>Your tutor shared an online class link</Text>
                        </View>
                        <Pressable
                          style={({ pressed }) => [styles.joinBtn, pressed && { opacity: 0.85 }]}
                          onPress={() => {
                            if (activeMeetingLink)
                              void Linking.openURL(activeMeetingLink).catch(() => undefined);
                          }}
                        >
                          <VideoIcon color="#FFFFFF" size={15} />
                          <Text style={styles.joinBtnText}>Join Live Class</Text>
                        </Pressable>
                      </View>
                    )
                  : null}

                {/* 2. Syllabus Checklist (Student Tick) */}
                <View style={styles.sectionCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>Syllabus Checklist</Text>
                    <Text style={styles.metaPill}>{`${syllabusItems.filter(i => i.studentChecked).length}/${syllabusItems.length} ticked`}</Text>
                  </View>
                  {syllabusItems.length === 0
                    ? <Text style={styles.emptyText}>No chapters added yet. Ask your tutor to add syllabus items.</Text>
                    : syllabusItems.slice(0, 12).map(item => (
                        <Pressable
                          key={item.id}
                          style={styles.chapterRow}
                          onPress={() => void handleToggleChapter(item)}
                        >
                          <View style={[styles.checkbox, item.studentChecked && styles.checkboxChecked]}>
                            {item.studentChecked ? <Text style={styles.checkmark}>✓</Text> : null}
                          </View>
                          <Pressable
                            style={{ flex: 1 }}
                            onPress={() => setReadingTarget({ subject: item.subject, chapterTitle: item.chapterTitle })}
                          >
                            <Text style={[styles.chapterTitle, item.studentChecked && styles.chapterDone]} numberOfLines={1}>
                              {item.chapterTitle}
                            </Text>
                            <Text style={styles.chapterSub}>{`${item.subject} · Tap to read notes`}</Text>
                          </Pressable>
                          {item.teacherChecked
                            ? <Text style={styles.teacherTick}>T✓</Text>
                            : null}
                        </Pressable>
                      ))}
                </View>

                {/* 3. Tests, Practice Quizzes & Privacy-Safe Area Leaderboard */}
                {demoRequestId
                  ? (
                      <>
                        <PracticeQuizzesCard demoRequestId={demoRequestId} onCompleted={() => loadData(demoRequestId)} />
                        <AreaLeaderboardCard demoRequestId={demoRequestId} />
                      </>
                    )
                  : null}

                <View style={styles.sectionCard}>
                  <Text style={styles.cardTitle}>Recent Test Scores</Text>
                  {tests.length === 0
                    ? <Text style={styles.emptyText}>No test scores yet. Keep practicing!</Text>
                    : tests.slice(0, 5).map(t => (
                        <View key={t.id} style={styles.testRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.testTitle} numberOfLines={1}>{t.title}</Text>
                            <Text style={styles.chapterSub}>{`${t.subject} · ${t.testDate}`}</Text>
                          </View>
                          <View style={styles.scorePill}>
                            <Text style={styles.scoreText}>{`${t.percentage}%`}</Text>
                          </View>
                        </View>
                      ))}
                </View>
              </>
            )}
      </ScrollView>

      <PinUnlockModal
        visible={exitOpen}
        onCancel={() => setExitOpen(false)}
        onSuccess={() => void handleUnlockedExit()}
      />
      {demoRequestId
        ? (
            <ChapterContentModal
              target={readingTarget}
              demoRequestId={demoRequestId}
              board={overview?.tuition.board || undefined}
              studentClass={overview?.tuition.studentClass || undefined}
              onClose={() => setReadingTarget(null)}
            />
          )
        : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F766E',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  timerBox: { gap: 1 },
  timerLabel: { fontSize: 10, fontWeight: '800', color: '#CCFBF1', letterSpacing: 0.7 },
  timerDigits: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  exitBtnText: { fontSize: 12.5, fontWeight: '800', color: '#0F766E' },
  body: { padding: 14, gap: 12, paddingBottom: 32 },
  streakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 16,
    padding: 14,
  },
  streakEyebrow: { fontSize: 10, fontWeight: '800', color: '#338A84', letterSpacing: 0.7 },
  streakTitle: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  streakSub: { fontSize: 12, color: '#475569', fontWeight: '500' },
  streakBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#338A84',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakNum: { fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
  loaderBox: { paddingVertical: 40, alignItems: 'center', gap: 8 },
  muted: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  joinCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#338A84',
    borderRadius: 16,
    padding: 14,
  },
  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#338A84',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  joinBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 9,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 11.5, color: '#64748B' },
  metaPill: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F766E',
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  emptyText: { fontSize: 12.5, color: '#64748B', paddingVertical: 4 },
  chapterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.8,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: '#338A84', borderColor: '#338A84' },
  checkmark: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  chapterTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  chapterDone: { textDecorationLine: 'line-through', color: '#64748B' },
  chapterSub: { fontSize: 11, color: '#64748B' },
  teacherTick: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  testTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  scorePill: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  scoreText: { fontSize: 12, fontWeight: '800', color: '#0F766E' },
});
