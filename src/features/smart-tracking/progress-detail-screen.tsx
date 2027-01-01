import type ViewShotType from 'react-native-view-shot';
import type { SmartTrackingOverview, SyllabusItem, TestItem } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  BackHandler,
  LayoutAnimation,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ArrowLeft } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { getItem, setItem } from '@/lib/storage';
import {
  addSyllabusChapter,
  createTuitionTest,
  deleteSyllabusChapter,
  deleteSyllabusSubject,
  fetchSmartTrackingOverview,
  importMasterSyllabus,
  toggleMutualSyllabusCheck,
} from './api';
import { AreaLeaderboardCard } from './area-leaderboard-card';
import { ChapterContentModal } from './chapter-content-modal';
import { PracticeQuizzesCard } from './chapter-quiz-modal';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const QUICK_SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'Hindi',
  'Social Science',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer',
];

const POSITIVE_FEEDBACK_CHIPS = [
  'Good concept clarity',
  'Improved speed',
  'Neat presentation',
  'Strong accuracy',
];

const IMPROVE_FEEDBACK_CHIPS = [
  'Needs more practice',
  'Revise formulas',
  'Time management',
  'Read questions carefully',
];

function parseFeedbackBullets(raw?: string | null): string[] {
  if (!raw)
    return [];
  return raw
    .split(/\r?\n/)
    .map(line => line.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);
}

function feedbackDotColor(text: string): string {
  const low = text.toLowerCase();
  if (POSITIVE_FEEDBACK_CHIPS.some(c => c.toLowerCase() === low) || /good|great|strong|improv|neat|clear|well|excellent/.test(low))
    return '#16A34A';
  if (IMPROVE_FEEDBACK_CHIPS.some(c => c.toLowerCase() === low) || /need|revis|practic|slow|careful|mistake|weak|focus/.test(low))
    return '#D97706';
  return '#0D9488';
}

function CircularProgressRing({
  percent,
  size = 68,
  stroke = 7,
}: {
  percent: number;
  size?: number;
  stroke?: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c * (1 - clamped / 100);
  const color = clamped === 100 ? '#16A34A' : '#0D9488';

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#E2E8F0"
          strokeWidth={stroke}
          fill="none"
        />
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
      <Text style={[styles.ringText, clamped === 100 && { color: '#15803D' }]}>
        {`${clamped}%`}
      </Text>
    </View>
  );
}

function BookPlusIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <Path d="M12 7v6M9 10h6" />
    </Svg>
  );
}

function PlusIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

function ChevronToggleIcon({ expanded }: { expanded: boolean }) {
  return (
    <Svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#475569"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={expanded ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'} />
    </Svg>
  );
}

function TrashIcon({ color = '#94A3B8', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </Svg>
  );
}

function WhatsAppIcon({ color = '#16A34A', size = 15 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      <Path d="M9.5 9.5c.3 1.4 1.6 3.1 3.2 4.1.6.4 1.2.4 1.6 0l.6-.6c.2-.2.6-.2.8 0l1 1c.2.2.2.6 0 .8l-.5.5c-.6.6-1.5.8-2.4.5-2.1-.7-4.4-2.8-5.4-4.9-.4-.9-.2-1.8.4-2.4l.5-.5c.2-.2.6-.2.8 0l1 1c.2.2.2.6 0 .8l-.6.6c-.4.4-.5 1-.2 1.5" />
    </Svg>
  );
}

function formatDateDMY(raw?: string | null): string {
  if (!raw)
    return '';
  const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m)
    return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime()))
    return String(raw);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function buildTestReportMessage(t: TestItem, studentName: string): string {
  const bullets = parseFeedbackBullets(t.teacherRemarks);
  const lines: string[] = [
    `*This is ${t.title} Report*`,
    '',
    `Student: ${studentName}`,
    `Subject: ${t.subject}`,
    `Date: ${formatDateDMY(t.testDate)}`,
    `Score: ${t.marksObtained}/${t.maxMarks} (${t.percentage}%) · Grade ${t.grade}`,
  ];
  if (t.trend === 'up' && t.trendDelta)
    lines.push(`Trend: ↑ +${t.trendDelta}% improvement`);
  else if (t.trend === 'down' && t.trendDelta)
    lines.push(`Trend: ↓ ${t.trendDelta}%`);
  if (t.isWeakTopic)
    lines.push('Status: Needs Revision');
  if (bullets.length > 0) {
    lines.push('', 'Teacher Feedback:');
    for (const b of bullets)
      lines.push(`• ${b}`);
  }
  lines.push('', '— Shared via Wellfind Academic');
  return lines.join('\n');
}

function loadViewShot(): (typeof ViewShotType) | null {
  try {
    const mod = require('react-native-view-shot');
    return (mod?.default ?? mod) as typeof ViewShotType;
  }
  catch {
    return null;
  }
}

function loadRNShare(): { open: (opts: Record<string, unknown>) => Promise<unknown> } | null {
  try {
    const mod = require('react-native-share');
    return (mod?.default ?? mod) ?? null;
  }
  catch {
    return null;
  }
}

function loadExpoSharing(): { isAvailableAsync: () => Promise<boolean>; shareAsync: (uri: string, opts?: Record<string, unknown>) => Promise<void> } | null {
  try {
    return require('expo-sharing');
  }
  catch {
    return null;
  }
}

async function shareTestOnWhatsApp(t: TestItem, studentName: string, pngUri?: string | null) {
  const reportTitle = `This is ${t.title} Report`;
  const message = buildTestReportMessage(t, studentName);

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
        // Fall through to expo-sharing file-only share below.
      }
    }
    const expoSharing = loadExpoSharing();
    if (expoSharing) {
      try {
        const canShareFile = await expoSharing.isAvailableAsync();
        if (canShareFile) {
          await expoSharing.shareAsync(fileUrl, {
            mimeType: 'image/png',
            dialogTitle: reportTitle,
            UTI: 'public.png',
          });
          return;
        }
      }
      catch {
        // Fall through to text share fallback if native sharing fails.
      }
    }
  }

  const waUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
  try {
    const canOpen = await Linking.canOpenURL(waUrl);
    if (canOpen) {
      await Linking.openURL(waUrl);
      return;
    }
  }
  catch {
    // Fallback to system share sheet below.
  }
  try {
    await Share.share({
      title: reportTitle,
      message,
    });
  }
  catch (err) {
    showMessage({ message: getErrorMessage(err), type: 'warning' });
  }
}

function TestReportCardItem({
  test: t,
  studentName,
}: {
  test: TestItem;
  studentName: string;
}) {
  const shotRef = React.useRef<ViewShotType | null>(null);
  const [sharing, setSharing] = React.useState(false);
  const bullets = parseFeedbackBullets(t.teacherRemarks);
  const ViewShotComp = React.useMemo(() => loadViewShot(), []);

  const handleShare = async () => {
    setSharing(true);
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
      await shareTestOnWhatsApp(t, studentName, pngUri);
    }
    finally {
      setSharing(false);
    }
  };

  const cardInner = (
    <View collapsable={false} style={styles.reportCaptureCard}>
      <View style={styles.testRowInner}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.chapTitle}>{t.title}</Text>
          <Text style={styles.metaText}>{`${t.subject} · ${formatDateDMY(t.testDate)}`}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={[styles.scoreText, t.isWeakTopic && { color: '#DC2626' }]}>{`${t.marksObtained}/${t.maxMarks} (${t.percentage}%)`}</Text>
          <Text style={styles.metaText}>{`Grade ${t.grade}${t.trend === 'up' ? ` ↑ +${t.trendDelta}%` : t.trend === 'down' ? ` ↓ ${t.trendDelta}%` : ''}`}</Text>
        </View>
      </View>
      {bullets.length > 0
        ? (
            <View style={styles.feedbackCard}>
              <Text style={styles.feedbackCardLabel}>Teacher Feedback</Text>
              <View style={styles.feedbackList}>
                {bullets.map((b, i) => {
                  const dot = feedbackDotColor(b);
                  return (
                    <View key={`${t.id}-fb-${i}`} style={styles.feedbackBulletRow}>
                      <View style={[styles.feedbackDot, { backgroundColor: dot }]} />
                      <Text style={styles.feedbackBulletText}>{b}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )
        : null}
      <View style={styles.reportCaptureFooter}>
        <Text style={styles.reportCaptureBrand}>{`Wellfind Academic · ${studentName}`}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.testRowWrap}>
      {ViewShotComp
        ? (
            <ViewShotComp
              ref={shotRef}
              options={{ format: 'png', quality: 1, result: 'tmpfile' }}
            >
              {cardInner}
            </ViewShotComp>
          )
        : cardInner}

      <View style={styles.testActionRow}>
        <Pressable
          style={({ pressed }) => [styles.waShareBtn, (pressed || sharing) && { opacity: 0.78 }]}
          disabled={sharing}
          onPress={() => void handleShare()}
          accessibilityRole="button"
          accessibilityLabel={`Share ${t.title} report PNG on WhatsApp`}
        >
          <WhatsAppIcon color="#15803D" size={14} />
          <Text style={styles.waShareText}>{sharing ? 'Creating PNG...' : 'Share Report on WhatsApp'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function fmtCompletedAt(iso?: string | null): string {
  if (!iso)
    return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()))
    return '';
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

const SUBJECTS_STORE_PREFIX = 'wf_extra_subjects_';

function readStoredSubjects(tuitionId: number): string[] {
  try {
    const saved = getItem<string[]>(`${SUBJECTS_STORE_PREFIX}${tuitionId}`);
    return Array.isArray(saved) ? saved.filter(s => typeof s === 'string' && s.trim().length > 0) : [];
  }
  catch {
    return [];
  }
}

function writeStoredSubjects(tuitionId: number, list: string[]) {
  void setItem(`${SUBJECTS_STORE_PREFIX}${tuitionId}`, list);
}

function useGroupedSubjects(items: SyllabusItem[], tests: TestItem[], extraSubjects: string[]) {
  const isIgnored = (s: string) => {
    const low = s.trim().toLowerCase();
    return !low || low === 'all school subjects' || low === 'all subjects';
  };
  const grouped = React.useMemo(() => {
    const map: Record<string, SyllabusItem[]> = {};
    for (const s of extraSubjects) {
      if (!isIgnored(s) && !map[s])
        map[s] = [];
    }
    for (const it of items) {
      const key = (it.subject || '').trim();
      if (isIgnored(key))
        continue;
      if (!map[key])
        map[key] = [];
      map[key].push(it);
    }
    return map;
  }, [items, extraSubjects]);

  const subjects = React.useMemo(() => {
    const set = new Set<string>(Object.keys(grouped));
    for (const t of tests) {
      const key = (t.subject || '').trim();
      if (!isIgnored(key))
        set.add(key);
    }
    return Array.from(set);
  }, [grouped, tests]);

  return { grouped, subjects };
}

// eslint-disable-next-line max-lines-per-function
function SubjectDropdownCard({
  subject,
  chapters,
  expanded,
  isTeacher,
  completedTimes,
  onToggleExpand,
  onToggleChapter,
  onDeleteChapter,
  onDeleteSubject,
  onAddChapter,
  onReadNotes,
}: {
  subject: string;
  chapters: SyllabusItem[];
  expanded: boolean;
  isTeacher: boolean;
  completedTimes: Record<number, string>;
  onToggleExpand: () => void;
  onToggleChapter: (item: SyllabusItem, actor: 'teacher' | 'student') => void;
  onDeleteChapter: (item: SyllabusItem) => void;
  onDeleteSubject: () => void;
  onAddChapter: () => void;
  onReadNotes: (item: SyllabusItem) => void;
}) {
  const done = chapters.filter(c => c.status === 'completed').length;
  const pct = chapters.length > 0 ? Math.round((done / chapters.length) * 100) : 0;
  const fullDone = chapters.length > 0 && done === chapters.length;

  return (
    <View style={[styles.subjectCard, fullDone && styles.subjectCardDone]}>
      <Pressable style={styles.subjectHead} onPress={onToggleExpand}>
        <View style={{ flex: 1, gap: 7 }}>
          <View style={styles.rowBetween}>
            <View style={styles.subjectNameRow}>
              <Text style={styles.subjectName} numberOfLines={1}>{subject}</Text>
              <Text style={[styles.subjectPct, fullDone && { color: '#15803D' }]}>
                {fullDone ? 'Done ✓' : `${done}/${chapters.length} · ${pct}%`}
              </Text>
              {isTeacher
                ? (
                    <Pressable
                      hitSlop={8}
                      style={({ pressed }) => [styles.inlineTrashBtn, pressed && styles.inlineTrashBtnPressed]}
                      onPress={(e) => {
                        e.stopPropagation();
                        onDeleteSubject();
                      }}
                      accessibilityLabel={`Delete ${subject}`}
                    >
                      <TrashIcon color="#94A3B8" size={13} />
                    </Pressable>
                  )
                : null}
            </View>
            <View style={[styles.dropdownPill, expanded && styles.dropdownPillOpen]}>
              <ChevronToggleIcon expanded={expanded} />
            </View>
          </View>
          <View style={styles.miniTrack}>
            <View style={[styles.miniFill, fullDone && { backgroundColor: '#16A34A' }, { width: `${pct}%` }]} />
          </View>
        </View>
      </Pressable>

      {expanded
        ? (
            <View style={styles.dropBody}>
              {chapters.length === 0
                ? <Text style={styles.emptySmall}>No chapters yet. Tap below to add like a book index.</Text>
                : chapters.map((item, idx) => {
                    const tChecked = Boolean(item.teacherChecked ?? (item.status === 'completed'));
                    const sChecked = Boolean(item.studentChecked);
                    const checked = tChecked && sChecked;
                    const stamp = tChecked ? fmtCompletedAt(completedTimes[item.id] || item.teacherCheckedAt || (item as { updatedAt?: string }).updatedAt) : '';
                    return (
                      <View
                        key={item.id}
                        style={[
                          styles.indexRow,
                          checked && (idx % 2 === 0 ? styles.indexRowCheckedEven : styles.indexRowCheckedOdd),
                        ]}
                      >
                        <Text style={styles.indexNum}>{`${idx + 1}.`}</Text>
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={styles.chapTitleRow}>
                            <Pressable
                              style={{ flexShrink: 1 }}
                              onPress={() => onReadNotes(item)}
                              accessibilityRole="button"
                              accessibilityLabel={`Read notes for ${item.chapterTitle}`}
                            >
                              <Text style={[styles.chapTitle, tChecked && styles.chapTitleDone]}>
                                {item.chapterTitle}
                              </Text>
                            </Pressable>
                            <Pressable
                              hitSlop={6}
                              style={({ pressed }) => [styles.readNotesPill, pressed && { opacity: 0.75 }]}
                              onPress={() => onReadNotes(item)}
                              accessibilityRole="button"
                              accessibilityLabel={`Read notes for ${item.chapterTitle}`}
                            >
                              <Text style={styles.readNotesPillText}>Notes</Text>
                            </Pressable>
                            {isTeacher
                              ? (
                                  <Pressable
                                    hitSlop={8}
                                    style={({ pressed }) => [styles.inlineTrashBtn, pressed && styles.inlineTrashBtnPressed]}
                                    onPress={() => onDeleteChapter(item)}
                                    accessibilityLabel={`Delete ${item.chapterTitle}`}
                                  >
                                    <TrashIcon color="#94A3B8" size={13} />
                                  </Pressable>
                                )
                              : null}
                          </View>
                          {tChecked && stamp ? <Text style={styles.stampText}>{`Teacher · ${stamp}${sChecked ? ' · Mutual ✓' : ''}`}</Text> : sChecked ? <Text style={styles.stampText}>Student checked ✓</Text> : null}
                        </View>
                        <View style={styles.dualTickWrap}>
                          <Pressable
                            hitSlop={6}
                            disabled={!isTeacher}
                            onPress={() => onToggleChapter(item, 'teacher')}
                            style={[styles.tickPill, tChecked && styles.tickPillTeacherDone, !isTeacher && { opacity: tChecked ? 0.9 : 0.45 }]}
                            accessibilityRole="button"
                            accessibilityLabel={`Teacher check ${item.chapterTitle}`}
                          >
                            <Text style={[styles.tickPillText, tChecked && styles.tickPillTextDone]}>
                              {tChecked ? 'T✓' : 'T'}
                            </Text>
                          </Pressable>
                          <Pressable
                            hitSlop={6}
                            disabled={isTeacher}
                            onPress={() => onToggleChapter(item, 'student')}
                            style={[styles.tickPill, sChecked && styles.tickPillStudentDone, isTeacher && { opacity: sChecked ? 0.9 : 0.45 }]}
                            accessibilityRole="button"
                            accessibilityLabel={`Student check ${item.chapterTitle}`}
                          >
                            <Text style={[styles.tickPillText, sChecked && styles.tickPillTextDone]}>
                              {sChecked ? 'S✓' : 'S'}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
              {isTeacher
                ? (
                    <Pressable
                      style={({ pressed }) => [styles.addTopicRow, pressed && { opacity: 0.8 }]}
                      onPress={onAddChapter}
                      accessibilityRole="button"
                      accessibilityLabel={`Add chapter in ${subject}`}
                    >
                      <Text style={styles.addTopicText}>Add Chapter</Text>
                    </Pressable>
                  )
                : null}
            </View>
          )
        : null}
    </View>
  );
}

// eslint-disable-next-line max-lines-per-function
function SyllabusDetailBody({
  data,
  onReload,
  openAddSignal,
}: {
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
  openAddSignal: number;
}) {
  const isTeacher = data.role === 'teacher' || data.role === 'admin';
  const [extraSubjects, setExtraSubjects] = React.useState<string[]>(() => readStoredSubjects(data.tuition.id));
  const [expandedSubj, setExpandedSubj] = React.useState<string | null>(null);
  const [completedTimes, setCompletedTimes] = React.useState<Record<number, string>>({});
  const [subjModal, setSubjModal] = React.useState(false);

  React.useEffect(() => {
    setExtraSubjects(readStoredSubjects(data.tuition.id));
  }, [data.tuition.id]);

  React.useEffect(() => {
    if (openAddSignal > 0)
      setSubjModal(true);
  }, [openAddSignal]);
  const [customSubj, setCustomSubj] = React.useState('');
  const [chapModalFor, setChapModalFor] = React.useState<string | null>(null);
  const [chapTitle, setChapTitle] = React.useState('');
  const [confirmDelete, setConfirmDelete] = React.useState<
    | { kind: 'subject'; subject: string }
    | { kind: 'chapter'; item: SyllabusItem }
    | null
  >(null);
  const [busy, setBusy] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [readingTarget, setReadingTarget] = React.useState<{ subject: string; chapterTitle: string } | null>(null);

  const handleImportMaster = async () => {
    setImporting(true);
    try {
      const res = await importMasterSyllabus(data.tuition.id, {
        board: data.tuition.board || undefined,
        studentClass: data.tuition.studentClass || undefined,
      });
      showMessage({
        message: res.message,
        type: res.importedCount > 0 ? 'success' : 'info',
      });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setImporting(false);
    }
  };

  const { grouped, subjects } = useGroupedSubjects(data.syllabus.items, data.tests, extraSubjects);
  const totalChap = subjects.reduce((s, k) => s + (grouped[k]?.length ?? 0), 0);
  const doneChap = subjects.reduce((s, k) => s + (grouped[k]?.filter(c => c.status === 'completed').length ?? 0), 0);
  const overallPct = totalChap > 0 ? Math.round((doneChap / totalChap) * 100) : 0;

  const toggleSubj = (s: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedSubj(prev => (prev === s ? null : s));
  };

  const addSubject = (name: string) => {
    const clean = name.trim();
    if (!clean)
      return;
    setExtraSubjects((p) => {
      const next = p.some(x => x.toLowerCase() === clean.toLowerCase()) ? p : [...p, clean];
      writeStoredSubjects(data.tuition.id, next);
      return next;
    });
    setExpandedSubj(clean);
    setCustomSubj('');
    setSubjModal(false);
  };

  const handleToggleChapter = async (item: SyllabusItem, actor: 'teacher' | 'student') => {
    if (actor === 'teacher' && !isTeacher)
      return;
    if (actor === 'student' && isTeacher)
      return;
    const patch = actor === 'teacher'
      ? { teacherChecked: !(item.teacherChecked ?? (item.status === 'completed')) }
      : { studentChecked: !item.studentChecked };
    if (actor === 'teacher' && patch.teacherChecked)
      setCompletedTimes(p => ({ ...p, [item.id]: new Date().toISOString() }));
    try {
      await toggleMutualSyllabusCheck(data.tuition.id, item.id, patch);
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  const handleAddChapter = async () => {
    if (!chapTitle.trim() || !chapModalFor)
      return;
    setBusy(true);
    try {
      await addSyllabusChapter(data.tuition.id, { subject: chapModalFor, chapterTitle: chapTitle.trim(), board: data.tuition.board || 'CBSE', studentClass: data.tuition.studentClass || '' });
      setChapTitle('');
      setExpandedSubj(chapModalFor);
      setChapModalFor(null);
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const handleDeleteChap = async (item: SyllabusItem) => {
    await deleteSyllabusChapter(data.tuition.id, item.id).catch(() => undefined);
    await onReload();
  };

  const handleDeleteSubj = async (s: string) => {
    setExtraSubjects((p) => {
      const next = p.filter(x => x !== s);
      writeStoredSubjects(data.tuition.id, next);
      return next;
    });
    if (expandedSubj === s)
      setExpandedSubj(null);
    if ((grouped[s]?.length ?? 0) === 0)
      return;
    await deleteSyllabusSubject(data.tuition.id, s).catch(() => undefined);
    await onReload();
  };

  const executeConfirmDelete = async () => {
    if (!confirmDelete)
      return;
    const target = confirmDelete;
    setConfirmDelete(null);
    if (target.kind === 'subject') {
      await handleDeleteSubj(target.subject);
      return;
    }
    await handleDeleteChap(target.item);
  };

  return (
    <View style={styles.stack}>
      {subjects.length === 0
        ? (
            <View style={styles.emptyHeroCard}>
              {isTeacher
                ? (
                    <Pressable style={styles.emptyPlusCircle} onPress={() => setSubjModal(true)}>
                      <BookPlusIcon color="#FFFFFF" size={24} />
                    </Pressable>
                  )
                : null}
              <Text style={styles.emptyTitle}>No subjects added yet</Text>
              <Text style={styles.emptyText}>
                {isTeacher ? 'Tap + to add subjects manually, or import the board syllabus in 1 tap.' : 'Your tutor has not added subjects yet.'}
              </Text>
              {isTeacher
                ? (
                    <Pressable
                      style={({ pressed }) => [styles.importPrimaryBtn, (importing || pressed) && { opacity: 0.85 }]}
                      disabled={importing}
                      onPress={() => void handleImportMaster()}
                      accessibilityRole="button"
                      accessibilityLabel="Import Board Syllabus"
                    >
                      {importing
                        ? <ActivityIndicator size="small" color="#FFFFFF" />
                        : <Text style={styles.importPrimaryText}>Import Board Syllabus</Text>}
                    </Pressable>
                  )
                : null}
            </View>
          )
        : (
            <>
              <View style={styles.overallGraphCard}>
                <CircularProgressRing percent={overallPct} size={68} stroke={7} />
                <View style={{ flex: 1, gap: 8 }}>
                  <View style={styles.kpiTitleRow}>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={styles.kpiTitle}>Overall Progress</Text>
                      <Text style={styles.metaText}>Syllabus completion across subjects</Text>
                    </View>
                    {isTeacher
                      ? (
                          <Pressable
                            style={({ pressed }) => [styles.importPillBtn, (importing || pressed) && { opacity: 0.8 }]}
                            disabled={importing}
                            onPress={() => void handleImportMaster()}
                            accessibilityRole="button"
                            accessibilityLabel="Import Board Syllabus"
                          >
                            <Text style={styles.importPillText}>
                              {importing ? 'Syncing...' : 'Import Board Syllabus'}
                            </Text>
                          </Pressable>
                        )
                      : null}
                  </View>
                  <View style={styles.kpiPillRow}>
                    <View style={styles.miniKpi}>
                      <Text style={styles.miniKpiVal}>{subjects.length}</Text>
                      <Text style={styles.miniKpiLbl}>{subjects.length === 1 ? 'Subject' : 'Subjects'}</Text>
                    </View>
                    <View style={[styles.miniKpi, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                      <Text style={[styles.miniKpiVal, { color: '#15803D' }]}>{doneChap}</Text>
                      <Text style={styles.miniKpiLbl}>Done</Text>
                    </View>
                    <View style={styles.miniKpi}>
                      <Text style={styles.miniKpiVal}>{Math.max(0, totalChap - doneChap)}</Text>
                      <Text style={styles.miniKpiLbl}>Pending</Text>
                    </View>
                  </View>
                </View>
              </View>

              {subjects.map(s => (
                <SubjectDropdownCard
                  key={s}
                  subject={s}
                  chapters={grouped[s] ?? []}
                  expanded={expandedSubj === s}
                  isTeacher={isTeacher}
                  completedTimes={completedTimes}
                  onToggleExpand={() => toggleSubj(s)}
                  onToggleChapter={(it, actor) => void handleToggleChapter(it, actor)}
                  onDeleteChapter={it => setConfirmDelete({ kind: 'chapter', item: it })}
                  onDeleteSubject={() => setConfirmDelete({ kind: 'subject', subject: s })}
                  onAddChapter={() => setChapModalFor(s)}
                  onReadNotes={it => setReadingTarget({ subject: it.subject || s, chapterTitle: it.chapterTitle })}
                />
              ))}
            </>
          )}

      <Modal visible={subjModal} transparent animationType="slide" onRequestClose={() => setSubjModal(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setSubjModal(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalTitle}>Add Subject</Text>
            <View style={styles.quickGrid}>
              {QUICK_SUBJECTS.filter(s => !subjects.some(x => x.toLowerCase() === s.toLowerCase())).map(s => (
                <Pressable key={s} style={styles.quickChip} onPress={() => addSubject(s)}>
                  <Text style={styles.quickChipText}>{`+ ${s}`}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput style={styles.input} placeholder="Or type custom subject..." placeholderTextColor="#94A3B8" value={customSubj} onChangeText={setCustomSubj} />
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setSubjModal(false)}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable style={styles.saveBtn} onPress={() => addSubject(customSubj)}><Text style={styles.saveText}>Add</Text></Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={Boolean(chapModalFor)} transparent animationType="fade" onRequestClose={() => setChapModalFor(null)}>
        <View style={styles.modalBackdropCenter}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{`Add Chapter · ${chapModalFor ?? ''}`}</Text>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Chapter / Topic Name</Text>
              <TextInput style={styles.input} placeholder="e.g. Linear Equations" placeholderTextColor="#94A3B8" value={chapTitle} onChangeText={setChapTitle} />
            </View>
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setChapModalFor(null)}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable style={styles.saveBtn} disabled={busy} onPress={() => void handleAddChapter()}><Text style={styles.saveText}>{busy ? 'Saving...' : 'Add'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(confirmDelete)} transparent animationType="fade" onRequestClose={() => setConfirmDelete(null)}>
        <View style={styles.modalBackdropCenter}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: '#B91C1C' }]}>
              {confirmDelete?.kind === 'subject'
                ? `Delete "${confirmDelete.subject}"?`
                : 'Delete Chapter?'}
            </Text>
            <Text style={styles.confirmBody}>
              {confirmDelete?.kind === 'subject'
                ? 'Deleting this subject will permanently delete all chapters inside it and their completion check status. This cannot be undone.'
                : `"${confirmDelete?.item.chapterTitle ?? ''}" and its completion check status will be permanently deleted. This cannot be undone.`}
            </Text>
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setConfirmDelete(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.dangerBtn} onPress={() => void executeConfirmDelete()}>
                <Text style={styles.saveText}>
                  {confirmDelete?.kind === 'subject' ? 'Delete Subject' : 'Delete Chapter'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <ChapterContentModal
        target={readingTarget}
        demoRequestId={data.tuition.id}
        board={data.tuition.board || undefined}
        studentClass={data.tuition.studentClass || undefined}
        onClose={() => setReadingTarget(null)}
      />
    </View>
  );
}

// eslint-disable-next-line max-lines-per-function
function TestsDetailBody({
  data,
  onReload,
}: {
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const router = useRouter();
  const isTeacher = data.role === 'teacher' || data.role === 'admin';
  const basePath = data.role === 'parent' ? '/parent/tracking' : '/(app)/tracking';
  const [filterSubj, setFilterSubj] = React.useState('All');
  const [testOpen, setTestOpen] = React.useState(false);
  const [subjDropdownOpen, setSubjDropdownOpen] = React.useState(false);
  const [testSubj, setTestSubj] = React.useState('');
  const [testTitle, setTestTitle] = React.useState('');
  const [marks, setMarks] = React.useState('');
  const [maxMarks, setMaxMarks] = React.useState('50');
  const [feedbackBullets, setFeedbackBullets] = React.useState<string[]>([]);
  const [feedbackDraft, setFeedbackDraft] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const toggleFeedbackChip = (label: string) => {
    setFeedbackBullets(prev => (prev.includes(label) ? prev.filter(x => x !== label) : [...prev, label]));
  };

  const addCustomFeedback = () => {
    const clean = feedbackDraft.trim().replace(/^[•\-*]\s*/, '');
    if (!clean)
      return;
    setFeedbackBullets(prev => (prev.some(x => x.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]));
    setFeedbackDraft('');
  };

  const storedSubjects = readStoredSubjects(data.tuition.id);
  const { subjects } = useGroupedSubjects(data.syllabus.items, data.tests, storedSubjects);

  React.useEffect(() => {
    if (testOpen && !subjects.includes(testSubj)) {
      setTestSubj(subjects[0] ?? '');
    }
  }, [testOpen, subjects, testSubj]);

  const openTestModal = () => {
    const latest = readStoredSubjects(data.tuition.id);
    const merged = Array.from(new Set([...subjects, ...latest]));
    setTestSubj(prev => (merged.includes(prev) ? prev : (merged[0] ?? '')));
    setSubjDropdownOpen(false);
    setTestOpen(true);
  };

  const filtered = filterSubj === 'All'
    ? data.tests
    : data.tests.filter(t => (t.subject || '').toLowerCase() === filterSubj.toLowerCase());
  const avgPct = filtered.length > 0
    ? Math.round(filtered.reduce((a, t) => a + Number(t.percentage || 0), 0) / filtered.length)
    : 0;
  const visibleWeak = filterSubj === 'All'
    ? data.weakTopics
    : data.weakTopics.filter(w => (w.subject || '').toLowerCase() === filterSubj.toLowerCase());

  const handleSaveTest = async () => {
    const m = Number(marks);
    const max = Number(maxMarks);
    if (!testSubj || !subjects.includes(testSubj)) {
      showMessage({ message: 'Please select a subject first (add it in Syllabus if missing).', type: 'warning' });
      return;
    }
    if (!testTitle.trim() || !Number.isFinite(m) || !Number.isFinite(max) || max <= 0) {
      showMessage({ message: 'Enter valid title and marks.', type: 'warning' });
      return;
    }
    setBusy(true);
    try {
      const pendingDraft = feedbackDraft.trim().replace(/^[•\-*]\s*/, '');
      const allBullets = pendingDraft && !feedbackBullets.some(x => x.toLowerCase() === pendingDraft.toLowerCase())
        ? [...feedbackBullets, pendingDraft]
        : feedbackBullets;
      const teacherRemarks = allBullets.length > 0 ? allBullets.map(b => `• ${b}`).join('\n') : undefined;
      await createTuitionTest(data.tuition.id, {
        title: testTitle.trim(),
        subject: testSubj,
        chapterTitle: testTitle.trim(),
        testType: 'weekly',
        marksObtained: m,
        maxMarks: max,
        ...(teacherRemarks ? { teacherRemarks } : {}),
      });
      setTestTitle('');
      setMarks('');
      setFeedbackBullets([]);
      setFeedbackDraft('');
      setSubjDropdownOpen(false);
      setTestOpen(false);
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
    <View style={styles.stack}>
      <AreaLeaderboardCard demoRequestId={data.tuition.id} />

      <PracticeQuizzesCard demoRequestId={data.tuition.id} onCompleted={onReload} />
      {data.tests.length === 0
        ? (
            <View style={styles.emptyHeroCard}>
              {isTeacher
                ? (
                    <Pressable style={styles.emptyPlusCircle} onPress={openTestModal}>
                      <PlusIcon color="#FFFFFF" size={26} />
                    </Pressable>
                  )
                : null}
              <Text style={styles.emptyTitle}>No tests recorded yet</Text>
              <Text style={styles.emptyText}>
                {isTeacher ? 'Tap + to log test marks for this student.' : 'Your tutor has not logged any tests yet.'}
              </Text>
            </View>
          )
        : (
            <>
              <View style={styles.kpiCard}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kpiTitle}>{filterSubj === 'All' ? 'All Subjects Tests' : `${filterSubj} Tests`}</Text>
                    <Text style={styles.metaText}>{`${filtered.length} test${filtered.length === 1 ? '' : 's'}${visibleWeak.length > 0 ? ` · ${visibleWeak.length} need revision` : ''}`}</Text>
                  </View>
                  <Text style={[styles.kpiBig, filtered.length > 0 && avgPct < 60 && { color: '#DC2626' }]}>{`${avgPct}%`}</Text>
                  {isTeacher
                    ? (
                        <Pressable style={styles.iconBtn} onPress={openTestModal} accessibilityLabel="Log test marks">
                          <PlusIcon color="#FFFFFF" size={18} />
                        </Pressable>
                      )
                    : null}
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                {['All', ...subjects].map(c => (
                  <Pressable key={c} style={[styles.filterChip, filterSubj === c && styles.filterChipActive]} onPress={() => setFilterSubj(c)}>
                    <Text style={[styles.filterChipText, filterSubj === c && { color: '#FFFFFF' }]}>{c}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {visibleWeak.length > 0
                ? (
                    <View style={styles.weakCard}>
                      <Text style={styles.weakTitle}>Needs Revision (&lt; 60%)</Text>
                      {visibleWeak.slice(0, 4).map(w => (
                        <Text key={w.testId} style={styles.weakItem}>{`• ${w.chapterTitle} (${w.subject}) — ${w.percentage}%`}</Text>
                      ))}
                    </View>
                  )
                : null}

              <View style={styles.indexCard}>
                {filtered.map(t => (
                  <TestReportCardItem
                    key={t.id}
                    test={t}
                    studentName={data.tuition.studentName || 'Student'}
                  />
                ))}
              </View>
            </>
          )}

      <Modal
        visible={testOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setSubjDropdownOpen(false);
          setTestOpen(false);
        }}
      >
        <View style={styles.modalBackdropCenter}>
          <View style={styles.modalCard}>
            <ScrollView style={{ maxHeight: 540 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
              <Text style={styles.modalTitle}>Log Test Marks</Text>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Subject</Text>
                {subjects.length === 0
                  ? (
                      <View style={styles.noSubjNotice}>
                        <Text style={styles.noSubjNoticeText}>
                          No subjects added yet. Add a subject in Syllabus first to log test marks.
                        </Text>
                        <Pressable
                          style={styles.goSyllabusBtn}
                          onPress={() => {
                            setTestOpen(false);
                            router.push(`${basePath}/syllabus/${data.tuition.id}` as any);
                          }}
                        >
                          <Text style={styles.goSyllabusBtnText}>Add Subject in Syllabus</Text>
                        </Pressable>
                      </View>
                    )
                  : (
                      <View style={{ gap: 6 }}>
                        <Pressable
                          style={[styles.selectTrigger, subjDropdownOpen && styles.selectTriggerOpen]}
                          onPress={() => setSubjDropdownOpen(v => !v)}
                          accessibilityRole="button"
                          accessibilityLabel="Select subject"
                        >
                          <Text style={[styles.selectTriggerText, !testSubj && { color: '#94A3B8' }]}>
                            {testSubj || 'Select subject'}
                          </Text>
                          <ChevronToggleIcon expanded={subjDropdownOpen} />
                        </Pressable>
                        {subjDropdownOpen
                          ? (
                              <ScrollView style={styles.selectMenu} nestedScrollEnabled>
                                {subjects.map((s) => {
                                  const active = testSubj === s;
                                  return (
                                    <Pressable
                                      key={s}
                                      style={[styles.selectOption, active && styles.selectOptionActive]}
                                      onPress={() => {
                                        setTestSubj(s);
                                        setSubjDropdownOpen(false);
                                      }}
                                    >
                                      <Text style={[styles.selectOptionText, active && styles.selectOptionTextActive]}>
                                        {s}
                                      </Text>
                                      {active ? <Text style={styles.selectCheck}>✓</Text> : null}
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            )
                          : null}
                      </View>
                    )}
              </View>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Test / Chapter Name</Text>
                <TextInput style={styles.input} placeholder="e.g. Chapter 1 Weekly Test" placeholderTextColor="#94A3B8" value={testTitle} onChangeText={setTestTitle} />
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Marks Obtained</Text>
                  <TextInput style={styles.input} placeholder="e.g. 42" placeholderTextColor="#94A3B8" keyboardType="numeric" value={marks} onChangeText={setMarks} />
                </View>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Out Of (Max)</Text>
                  <TextInput style={styles.input} placeholder="e.g. 50" placeholderTextColor="#94A3B8" keyboardType="numeric" value={maxMarks} onChangeText={setMaxMarks} />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <View style={styles.rowBetween}>
                  <Text style={styles.fieldLabel}>Feedback (Optional)</Text>
                  <Text style={styles.feedbackHint}>Tap or add bullets</Text>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  nestedScrollEnabled
                  contentContainerStyle={styles.fbChipScrollRows}
                >
                  {[0, 1, 2].map((rowIdx) => {
                    const allChips = [
                      ...POSITIVE_FEEDBACK_CHIPS.map(label => ({ label, kind: 'good' as const })),
                      ...IMPROVE_FEEDBACK_CHIPS.map(label => ({ label, kind: 'warn' as const })),
                    ];
                    const rowChips = allChips.filter((_, i) => i % 3 === rowIdx);
                    return (
                      <View key={`fb-row-${rowIdx}`} style={styles.fbChipRow}>
                        {rowChips.map((chip) => {
                          const active = feedbackBullets.includes(chip.label);
                          const isGood = chip.kind === 'good';
                          return (
                            <Pressable
                              key={chip.label}
                              style={[
                                styles.fbChip,
                                isGood ? styles.fbChipGood : styles.fbChipWarn,
                                active && (isGood ? styles.fbChipGoodActive : styles.fbChipWarnActive),
                              ]}
                              onPress={() => toggleFeedbackChip(chip.label)}
                            >
                              <Text
                                style={[
                                  styles.fbChipText,
                                  { color: isGood ? (active ? '#14532D' : '#15803D') : (active ? '#78350F' : '#B45309') },
                                ]}
                              >
                                {`${active ? '✓ ' : '+ '}${chip.label}`}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={styles.fbAddRow}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Add custom bullet point..."
                    placeholderTextColor="#94A3B8"
                    value={feedbackDraft}
                    onChangeText={setFeedbackDraft}
                    onSubmitEditing={addCustomFeedback}
                    returnKeyType="done"
                  />
                  <Pressable style={styles.fbAddBtn} onPress={addCustomFeedback} accessibilityLabel="Add feedback point">
                    <PlusIcon color="#0F766E" size={18} />
                  </Pressable>
                </View>

                {feedbackBullets.length > 0
                  ? (
                      <View style={styles.feedbackPreviewBox}>
                        {feedbackBullets.map(b => (
                          <View key={b} style={styles.feedbackPreviewRow}>
                            <View style={[styles.feedbackDot, { backgroundColor: feedbackDotColor(b) }]} />
                            <Text style={[styles.feedbackBulletText, { flex: 1 }]}>{b}</Text>
                            <Pressable hitSlop={8} onPress={() => setFeedbackBullets(p => p.filter(x => x !== b))}>
                              <Text style={styles.fbRemoveX}>×</Text>
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    )
                  : null}
              </View>

              <View style={styles.modalActions}>
                <Pressable
                  style={styles.cancelBtn}
                  onPress={() => {
                    setSubjDropdownOpen(false);
                    setTestOpen(false);
                  }}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.saveBtn, (busy || subjects.length === 0 || !testSubj) && { opacity: 0.5 }]}
                  disabled={busy || subjects.length === 0 || !testSubj}
                  onPress={() => void handleSaveTest()}
                >
                  <Text style={styles.saveText}>{busy ? 'Saving...' : 'Save Score'}</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function ProgressDetailScreen({
  demoRequestId,
  mode,
}: {
  demoRequestId: number;
  mode: 'syllabus' | 'tests';
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = React.useState<SmartTrackingOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [addSubjSignal, setAddSubjSignal] = React.useState(0);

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

  const title = mode === 'syllabus' ? 'Syllabus' : 'Tests & Scores';
  const personName = data ? (data.role === 'parent' ? data.tuition.teacherName : data.tuition.studentName) : 'Student';
  const basePath = data?.role === 'parent' ? '/parent/tracking' : '/(app)/tracking';

  const handleBack = React.useCallback(() => {
    router.replace(`${basePath}/${demoRequestId}?tab=progress` as any);
  }, [router, basePath, demoRequestId]);

  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [handleBack]);

  const isTeacher = data?.role === 'teacher' || data?.role === 'admin';

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title={title}
        subtitle={`${personName} · Progress`}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          void load().finally(() => setRefreshing(false));
        }}
        bottomInset={insets.bottom + 140}
      >
        <View style={styles.breadcrumbRow}>
          <Pressable style={styles.backPill} onPress={handleBack}>
            <ArrowLeft width={14} height={14} color="#0F766E" />
            <Text style={styles.backPillText}>{personName}</Text>
          </Pressable>
          <Text style={styles.crumbSlash}>/</Text>
          <Text style={styles.crumbMuted}>Progress</Text>
          <Text style={styles.crumbSlash}>/</Text>
          <Text style={styles.crumbCurrent}>{mode === 'syllabus' ? 'Syllabus' : 'Tests'}</Text>
        </View>

        {loading || !data
          ? <ActivityIndicator size="large" color="#0D9488" style={{ marginTop: 32 }} />
          : mode === 'syllabus'
            ? <SyllabusDetailBody data={data} onReload={load} openAddSignal={addSubjSignal} />
            : <TestsDetailBody data={data} onReload={load} />}
      </Screen>

      {mode === 'syllabus' && isTeacher && !loading
        ? (
            <Pressable
              style={({ pressed }) => [styles.screenFab, { bottom: 34 }, pressed && { opacity: 0.88, transform: [{ scale: 0.95 }] }]}
              onPress={() => setAddSubjSignal(n => n + 1)}
              accessibilityRole="button"
              accessibilityLabel="Add subject"
            >
              <PlusIcon color="#0F766E" size={20} />
            </Pressable>
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 11 },
  breadcrumbRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, flexWrap: 'wrap' },
  backPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#CCFBF1', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  backPillText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  crumbSlash: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },
  crumbMuted: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  crumbCurrent: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  kpiCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 9 },
  overallGraphCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 15, borderWidth: 1, borderColor: '#E2E8F0' },
  ringText: { position: 'absolute', fontSize: 15, fontWeight: '800', color: '#0F766E' },
  kpiPillRow: { flexDirection: 'row', gap: 7 },
  miniKpi: { flex: 1, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingVertical: 6, alignItems: 'center', gap: 1 },
  miniKpiVal: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  miniKpiLbl: { fontSize: 9.5, fontWeight: '600', color: '#64748B' },
  splitTopRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  progressSummaryBox: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', gap: 9, justifyContent: 'center' },
  addSubjTile: { width: 58, backgroundColor: '#0F766E', borderRadius: 16, alignItems: 'center', justifyContent: 'center', elevation: 1 },
  screenFab: {
    position: 'absolute',
    right: 26,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DCFCE7',
    borderWidth: 1.8,
    borderStyle: 'dashed',
    borderColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  subjectNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  inlineTrashBtn: { padding: 4, borderRadius: 6, backgroundColor: 'transparent', opacity: 0.6 },
  inlineTrashBtnPressed: { backgroundColor: '#FEF2F2', opacity: 1 },
  kpiTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  kpiBig: { fontSize: 20, fontWeight: '800', color: '#0F766E' },
  iconBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#0F766E', alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  progressTrack: { height: 7, backgroundColor: '#E2E8F0', borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#0D9488', borderRadius: 999 },
  metaText: { fontSize: 11.5, color: '#64748B' },
  subjectCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' },
  subjectCardDone: { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' },
  subjectHead: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13 },
  subjectDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#0D9488' },
  subjectName: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  subjectPct: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  miniTrack: { height: 5, backgroundColor: '#E2E8F0', borderRadius: 999, overflow: 'hidden' },
  miniFill: { height: '100%', backgroundColor: '#0D9488', borderRadius: 999 },
  subjectRightMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dropdownPill: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownPillOpen: {
    backgroundColor: '#F0FDFA',
    borderColor: '#99F6E4',
  },
  chevron: { fontSize: 16, fontWeight: '800', color: '#64748B', paddingLeft: 2 },
  trashBtn: { padding: 5, borderRadius: 6, backgroundColor: '#FEF2F2' },
  dropBody: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingHorizontal: 13, paddingBottom: 12 },
  dropFooter: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 10 },
  addChapterFab: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#0F766E', alignItems: 'center', justifyContent: 'center', elevation: 2 },
  indexRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 11, marginHorizontal: -13, paddingHorizontal: 13, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  indexRowCheckedEven: { backgroundColor: '#F4FBF6', borderBottomColor: '#E5F5EB' },
  indexRowCheckedOdd: { backgroundColor: '#E8F7EE', borderBottomColor: '#D6EFE0' },
  indexNum: { width: 20, fontSize: 12, fontWeight: '800', color: '#64748B' },
  chapCheck: { width: 21, height: 21, borderRadius: 6, borderWidth: 1.8, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  chapCheckDone: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  chapCheckText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  chapTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chapTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  chapTitleDone: { color: '#166534' },
  stampText: { fontSize: 10.5, fontWeight: '600', color: '#15803D' },
  addTopicRow: {
    marginTop: 8,
    width: '100%',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#5EEAD4',
    backgroundColor: '#F0FDFA',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTopicText: { fontSize: 12.5, fontWeight: '700', color: '#0F766E' },
  indexCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, paddingVertical: 4 },
  testRowWrap: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 8 },
  reportCaptureCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 10, gap: 8 },
  reportCaptureFooter: { alignItems: 'flex-end', paddingTop: 2 },
  reportCaptureBrand: { fontSize: 9.5, fontWeight: '600', color: '#94A3B8' },
  testRowInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  testActionRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  waShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  waShareText: { fontSize: 11.5, fontWeight: '700', color: '#15803D' },
  feedbackCard: { backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 10, paddingVertical: 8, gap: 5 },
  feedbackCardLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.4 },
  feedbackList: { gap: 4 },
  feedbackBulletRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  feedbackDot: { width: 6, height: 6, borderRadius: 3, flexShrink: 0 },
  feedbackBulletText: { fontSize: 12, color: '#334155', fontWeight: '500', lineHeight: 16 },
  feedbackHint: { fontSize: 10.5, color: '#94A3B8', fontWeight: '600' },
  fbChipScrollRows: { flexDirection: 'column', gap: 6, paddingRight: 8 },
  fbChipRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  fbChip: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  fbChipGood: { backgroundColor: '#F4FBF6', borderColor: '#BBF7D0' },
  fbChipGoodActive: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
  fbChipWarn: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  fbChipWarnActive: { backgroundColor: '#FEF3C7', borderColor: '#D97706' },
  fbChipText: { fontSize: 11, fontWeight: '700' },
  fbAddRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  fbAddBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', alignItems: 'center', justifyContent: 'center' },
  feedbackPreviewBox: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, gap: 6 },
  feedbackPreviewRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  fbRemoveX: { fontSize: 16, fontWeight: '700', color: '#94A3B8', paddingHorizontal: 4 },
  testRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 8 },
  scoreText: { fontSize: 13, fontWeight: '800', color: '#0F766E' },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  filterChipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  weakCard: { backgroundColor: '#FEF2F2', borderRadius: 14, padding: 13, borderWidth: 1, borderColor: '#FECACA', gap: 4 },
  weakTitle: { fontSize: 12.5, fontWeight: '800', color: '#B91C1C' },
  weakItem: { fontSize: 12, color: '#7F1D1D', fontWeight: '600' },
  emptyHeroCard: { backgroundColor: '#FFFFFF', borderRadius: 18, paddingVertical: 40, paddingHorizontal: 22, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CBD5E1', alignItems: 'center', gap: 10 },
  emptyPlusCircle: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#0F766E', alignItems: 'center', justifyContent: 'center', elevation: 2 },
  importPrimaryBtn: {
    marginTop: 8,
    backgroundColor: '#338A84',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    minWidth: 180,
    alignItems: 'center',
  },
  importPrimaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  kpiTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  importPillBtn: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  importPillText: { color: '#0F766E', fontSize: 10.5, fontWeight: '800' },
  emptyTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  emptyText: { fontSize: 12, color: '#64748B', textAlign: 'center' },
  emptySmall: { fontSize: 12, color: '#64748B', paddingVertical: 10, textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalBackdropCenter: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 20 },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 28, gap: 11 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, gap: 10 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  quickChip: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  quickChipText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  fieldGroup: { gap: 5 },
  fieldLabel: { fontSize: 11.5, fontWeight: '400', color: '#64748B' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13.5, color: '#0F172A' },
  selectTrigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  selectTriggerOpen: { borderColor: '#0D9488', backgroundColor: '#F0FDFA' },
  selectTriggerText: { fontSize: 13.5, fontWeight: '600', color: '#0F172A', flex: 1 },
  selectMenu: { maxHeight: 180, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', borderRadius: 10, overflow: 'hidden' },
  selectOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  selectOptionActive: { backgroundColor: '#F0FDFA' },
  selectOptionText: { fontSize: 13.5, color: '#0F172A', fontWeight: '500' },
  selectOptionTextActive: { color: '#0F766E', fontWeight: '700' },
  selectCheck: { fontSize: 13, fontWeight: '800', color: '#0F766E' },
  noSubjNotice: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, gap: 8, alignItems: 'center' },
  noSubjNoticeText: { fontSize: 12, color: '#475569', textAlign: 'center', lineHeight: 17 },
  goSyllabusBtn: { backgroundColor: '#0F766E', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  goSyllabusBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  cancelText: { fontWeight: '700', color: '#475569' },
  saveBtn: { flex: 1, backgroundColor: '#0F766E', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  dangerBtn: { flex: 1, backgroundColor: '#DC2626', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  confirmBody: { fontSize: 13, lineHeight: 19, color: '#475569' },
  saveText: { fontWeight: '800', color: '#FFFFFF' },
  dualTickWrap: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
  tickPill: { minWidth: 30, height: 24, borderRadius: 7, paddingHorizontal: 6, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  tickPillTeacherDone: { backgroundColor: '#338A84', borderColor: '#338A84' },
  tickPillStudentDone: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  tickPillText: { fontSize: 11, fontWeight: '800', color: '#64748B' },
  tickPillTextDone: { color: '#FFFFFF' },
  readNotesPill: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  readNotesPillText: { fontSize: 10, fontWeight: '800', color: '#0F766E' },
});
