import type { DailySessionItem, ScheduleRequestItem, SmartTrackingOverview, TimetableDayItem } from './api';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as React from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path, Rect } from 'react-native-svg';

import { NavigateMapsIconButton } from '@/components/wf/google-maps-nav';
import { CHANNEL_ID } from '@/features/notifications/push';
import { getErrorMessage } from '@/lib/api/client';
import { checkInSession, checkOutSession, createScheduleRequest, sendDelayAlert, updateSessionHomework } from './api';
import { ClassTimingModal, formatMinutesLabel, parseClassSlot } from './class-timing-modal';
import { buildSessionSpeechText, ListenButton } from './listen-button';
import { MonthlyScheduleCalendarModal } from './monthly-schedule-calendar';
import { isValidHttpsMeetingUrl, OnlineClassLinkModal, OnlineClassRow, VideoIcon } from './online-class-card';

const FOCUS_OPTIONS: Array<{ key: 'high' | 'medium' | 'needs_attention'; label: string; color: string; bg: string }> = [
  { key: 'high', label: 'High Focus', color: '#15803D', bg: '#DCFCE7' },
  { key: 'medium', label: 'Medium', color: '#B45309', bg: '#FEF3C7' },
  { key: 'needs_attention', label: 'Needs Help', color: '#B91C1C', bg: '#FEE2E2' },
];

function PunchInIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <Path d="M10 17l5-5-5-5" />
      <Path d="M15 12H3" />
    </Svg>
  );
}

function CalendarIcon({ color = '#0F766E', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="3" y="4" width="18" height="18" rx="2" />
      <Path d="M16 2v4M8 2v4M3 10h18" />
    </Svg>
  );
}

function PencilIcon({ color = '#0F766E', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <Path d="m15 5 4 4" />
    </Svg>
  );
}

type SpeechRecognitionLike = {
  ExpoSpeechRecognitionModule?: {
    requestPermissionsAsync: () => Promise<{ granted: boolean }>;
    start: (opts: { lang: string; interimResults?: boolean; continuous?: boolean }) => void;
    stop: () => void;
    abort: () => void;
    addListener: (event: string, cb: (ev: any) => void) => { remove: () => void };
  };
};

function loadSpeechRecognition(): SpeechRecognitionLike['ExpoSpeechRecognitionModule'] | null {
  try {
    // Lazy require so older dev builds without the rebuilt native module never crash on mount.

    const mod = require('expo-speech-recognition') as SpeechRecognitionLike;
    return mod?.ExpoSpeechRecognitionModule ?? null;
  }
  catch {
    return null;
  }
}

function MicIcon({ color = '#338A84', size = 17 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="9" y="2" width="6" height="12" rx="3" />
      <Path d="M5 10a7 7 0 0 0 14 0" />
      <Path d="M12 17v5" />
      <Path d="M8 22h8" />
    </Svg>
  );
}

function PunchOutIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <Path d="M16 17l5-5-5-5" />
      <Path d="M21 12H9" />
    </Svg>
  );
}

function fmtTime(iso?: string | null) {
  if (!iso)
    return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function fmtElapsedClock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

function LiveClassTimer({
  checkInAt,
  sessionId,
  durationMinutes,
  isTeacher,
  studentName,
}: {
  checkInAt?: string | null;
  sessionId: number;
  durationMinutes: number;
  isTeacher: boolean;
  studentName: string;
}) {
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const remindedRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const startMs = checkInAt ? Date.parse(checkInAt) : Number.NaN;
  const elapsedSec = Number.isFinite(startMs) ? Math.max(0, (nowMs - startMs) / 1000) : 0;
  const elapsedMin = Math.floor(elapsedSec / 60);
  const remainingMin = durationMinutes - elapsedMin;
  const isOverdue = remainingMin < 0;
  const needsCheckoutReminder = isTeacher && elapsedMin >= durationMinutes + 15;

  React.useEffect(() => {
    if (!needsCheckoutReminder || remindedRef.current === sessionId)
      return;
    remindedRef.current = sessionId;
    Notifications.scheduleNotificationAsync({
      content: {
        title: 'Class Time Complete · Check Out',
        body: `Your ${durationMinutes} min class with ${studentName} ended 15+ mins ago. Please tap End Class & Log Topic.`,
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: null,
    }).catch(() => undefined);
  }, [needsCheckoutReminder, sessionId, durationMinutes, studentName]);

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.timerRow}>
        <Text style={[styles.timerDigits, isOverdue && { color: '#DC2626' }]}>{fmtElapsedClock(elapsedSec)}</Text>
        <Text style={[styles.timerMeta, isOverdue && { color: '#B91C1C', fontWeight: '700' }]}>
          {isOverdue ? `Overtime +${Math.abs(remainingMin)} min` : `${remainingMin} min left`}
        </Text>
      </View>
      {needsCheckoutReminder
        ? (
            <View style={styles.overdueAlert}>
              <Text style={styles.overdueAlertText}>
                Class time ended 15+ min ago — please End Class & Log Topic (auto-end is OFF).
              </Text>
            </View>
          )
        : null}
    </View>
  );
}

function fmtNiceDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime()))
    return isoDate;
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

const RESCHEDULE_DURATIONS = ['Same', '1 hr', '1.5 hr', '2 hr', '2.5 hr', '3 hr'];
const EXTEND_DURATIONS = ['+30 min', '+1 hr', '+1.5 hr', '+2 hr'];
const SECOND_SLOT_TIMES = ['7:00 AM', '8:00 AM', '9:00 AM', '11:00 AM', '4:00 PM', '7:00 PM', '8:00 PM'];
type RescheduleKind = 'off_day' | 'extend' | 'second_slot';

function buildTargetDates(baseIso: string, count = 10): { key: string; label: string; isWeekend: boolean }[] {
  const start = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()))
    return [];
  const out: { key: string; label: string; isWeekend: boolean }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    if (key === baseIso)
      continue;
    const dow = d.getUTCDay();
    const dayStr = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    out.push({ key, label: dayStr, isWeekend: dow === 0 || dow === 6 });
  }
  return out;
}

// eslint-disable-next-line max-lines-per-function
function DayScheduleModal({
  day,
  isTeacher,
  demoRequestId,
  defaultSlot,
  scheduleRequests,
  onSaved,
  onClose,
}: {
  day: TimetableDayItem | null;
  isTeacher: boolean;
  demoRequestId: number;
  defaultSlot?: string | null;
  scheduleRequests: ScheduleRequestItem[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = React.useState<'menu' | 'details' | 'reschedule'>('menu');
  const [reschedKind, setReschedKind] = React.useState<RescheduleKind>('off_day');
  const [secondSlotTime, setSecondSlotTime] = React.useState('7:00 AM');
  const [targetDate, setTargetDate] = React.useState('');
  const [durationChoice, setDurationChoice] = React.useState('Same');
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const targetOptions = React.useMemo(
    () => (day ? buildTargetDates(day.dateKey, 21) : []),
    [day],
  );

  const filteredTargets = React.useMemo(() => {
    if (reschedKind === 'off_day')
      return targetOptions.filter(o => o.isWeekend);
    if (reschedKind === 'extend')
      return targetOptions.filter(o => !o.isWeekend);
    return targetOptions;
  }, [reschedKind, targetOptions]);

  const existingChange = React.useMemo(() => {
    if (!day)
      return null;
    const active = scheduleRequests.filter(r => r.status !== 'rejected');
    return active.find(r => r.requestType === 'leave' && r.requestedDate === day.dateKey)
      ?? active.find(r => r.requestType === 'reschedule' && r.originalDate === day.dateKey)
      ?? active.find(r => (r.requestType === 'reschedule' || r.requestType === 'extra_class') && r.requestedDate === day.dateKey)
      ?? null;
  }, [day, scheduleRequests]);

  React.useEffect(() => {
    if (!day)
      return;
    setMode(existingChange ? 'details' : 'menu');
    setReason('');
    setDurationChoice('Same');
    const firstWeekend = targetOptions.find(o => o.isWeekend);
    setTargetDate(existingChange?.requestedDate || firstWeekend?.key || targetOptions[0]?.key || '');
  }, [day, existingChange, targetOptions]);

  if (!day)
    return null;

  const isOff = !day.isClassDay;

  const submit = async (requestType: 'extra_class' | 'leave' | 'reschedule') => {
    if (requestType === 'reschedule' && !targetDate) {
      showMessage({ message: 'Please pick a target date to reschedule.', type: 'warning' });
      return;
    }
    setBusy(true);
    try {
      const slotLabel = requestType !== 'reschedule'
        ? (defaultSlot || 'Flexible')
        : reschedKind === 'off_day'
          ? `Off Day · ${durationChoice === 'Same' ? (defaultSlot || 'Flexible') : durationChoice}`
          : reschedKind === 'extend'
            ? `Extended ${durationChoice === 'Same' ? '+1 hr' : durationChoice}${defaultSlot ? ` · ${defaultSlot.split('(')[0].trim()}` : ''}`
            : `2nd Slot · ${secondSlotTime}${durationChoice !== 'Same' ? ` (${durationChoice})` : ''}`;
      const defaultMsg = requestType === 'extra_class'
        ? 'Makeup / extra class scheduled'
        : requestType === 'leave'
          ? 'Unable to attend class on this day'
          : isTeacher
            ? 'Discussed on phone'
            : 'Requesting to reschedule this class';
      const res = await createScheduleRequest(demoRequestId, {
        requestType,
        ...(requestType === 'reschedule' ? { originalDate: day.dateKey, requestedDate: targetDate } : { requestedDate: day.dateKey }),
        requestedSlot: slotLabel,
        reason: reason.trim() || defaultMsg,
        autoApprove: isTeacher,
      });
      showMessage({ message: res?.message || 'Schedule updated!', type: 'success' });
      setReason('');
      onClose();
      await onSaved();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <Text style={styles.modalTitle}>{fmtNiceDate(day.dateKey)}</Text>
          <Text style={styles.metaText}>
            {isOff
              ? 'Day off — schedule a makeup or extra class (e.g. Saturday/Sunday).'
              : mode === 'reschedule'
                ? 'Move this class to another date (parent gets instant alert).'
                : `Scheduled class · ${day.slot || defaultSlot || 'Flexible'}`}
          </Text>

          {mode === 'details' && existingChange
            ? (
                <View style={styles.detailCard}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Status</Text>
                    <View style={[styles.detailBadge, existingChange.requestType === 'leave' && styles.detailBadgeLeave]}>
                      <Text style={[styles.detailBadgeText, existingChange.requestType === 'leave' && { color: '#B91C1C' }]}>
                        {existingChange.requestType === 'extra_class'
                          ? 'Extra Class'
                          : existingChange.requestType === 'leave'
                            ? 'Leave'
                            : 'Rescheduled'}
                        {existingChange.status === 'approved' ? ' · Confirmed' : ' · Pending'}
                      </Text>
                    </View>
                  </View>
                  {existingChange.originalDate && existingChange.requestType === 'reschedule'
                    ? (
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>From</Text>
                          <Text style={styles.detailValue}>{fmtNiceDate(existingChange.originalDate)}</Text>
                        </View>
                      )
                    : null}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>
                      {existingChange.requestType === 'extra_class' ? 'Scheduled For' : 'Moved To'}
                    </Text>
                    <Text style={[styles.detailValue, { color: '#4338CA' }]}>
                      {fmtNiceDate(existingChange.requestedDate)}
                    </Text>
                  </View>
                  {existingChange.requestedSlot
                    ? (
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Timing</Text>
                          <Text style={styles.detailValue}>{existingChange.requestedSlot}</Text>
                        </View>
                      )
                    : null}
                  {existingChange.reason
                    ? (
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Note</Text>
                          <Text style={[styles.detailValue, { flex: 1, textAlign: 'right' }]}>{existingChange.reason}</Text>
                        </View>
                      )
                    : null}
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                    <Pressable style={styles.cancelBtn} onPress={onClose}>
                      <Text style={styles.cancelText}>Close</Text>
                    </Pressable>
                    <Pressable style={styles.saveBtn} onPress={() => setMode('reschedule')}>
                      <Text style={styles.saveText}>Edit Reschedule</Text>
                    </Pressable>
                  </View>
                </View>
              )
            : mode === 'reschedule'
              ? (
                  <View style={{ gap: 9 }}>
                    {/* 3 clear reschedule types */}
                    <View style={styles.reschedKindTrack}>
                      {([
                        { key: 'off_day', label: 'Off Day' },
                        { key: 'extend', label: 'Extend' },
                        { key: 'second_slot', label: '2nd Slot' },
                      ] as const).map(k => (
                        <Pressable
                          key={k.key}
                          style={[styles.reschedKindPill, reschedKind === k.key && styles.reschedKindPillActive]}
                          onPress={() => {
                            setReschedKind(k.key);
                            const nextList = k.key === 'off_day'
                              ? targetOptions.filter(o => o.isWeekend)
                              : k.key === 'extend'
                                ? targetOptions.filter(o => !o.isWeekend)
                                : targetOptions;
                            setTargetDate(nextList[0]?.key || targetOptions[0]?.key || '');
                            setDurationChoice(k.key === 'extend' ? '+1 hr' : 'Same');
                          }}
                        >
                          <Text style={[styles.reschedKindText, reschedKind === k.key && styles.reschedKindTextActive]}>
                            {k.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Text style={styles.label}>
                      {reschedKind === 'off_day'
                        ? 'Select Off Day (Sat / Sun)'
                        : reschedKind === 'extend'
                          ? 'Extend Class On'
                          : 'Add 2nd Visit On'}
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                      {(filteredTargets.length > 0 ? filteredTargets : targetOptions).map(opt => (
                        <Pressable
                          key={opt.key}
                          style={[styles.targetDateChip, targetDate === opt.key && styles.targetDateChipActive]}
                          onPress={() => setTargetDate(opt.key)}
                        >
                          <Text style={[styles.targetDateText, targetDate === opt.key && { color: '#FFFFFF' }]}>
                            {opt.label}
                          </Text>
                          {opt.isWeekend
                            ? (
                                <Text style={[styles.targetWeekendTag, targetDate === opt.key && { color: '#CCFBF1' }]}>
                                  Off day
                                </Text>
                              )
                            : null}
                        </Pressable>
                      ))}
                    </ScrollView>

                    {reschedKind === 'second_slot'
                      ? (
                          <>
                            <Text style={styles.label}>2nd Visit Time</Text>
                            <View style={styles.durChipWrap}>
                              {SECOND_SLOT_TIMES.map(t => (
                                <Pressable
                                  key={t}
                                  style={[styles.durChip, secondSlotTime === t && styles.durChipActive]}
                                  onPress={() => setSecondSlotTime(t)}
                                >
                                  <Text style={[styles.durChipText, secondSlotTime === t && { color: '#FFFFFF' }]}>{t}</Text>
                                </Pressable>
                              ))}
                            </View>
                          </>
                        )
                      : null}

                    <Text style={styles.label}>
                      {reschedKind === 'extend' ? 'Extra Time Added' : 'Duration on New Date'}
                    </Text>
                    <View style={styles.durChipWrap}>
                      {(reschedKind === 'extend' ? EXTEND_DURATIONS : RESCHEDULE_DURATIONS).map(d => (
                        <Pressable
                          key={d}
                          style={[styles.durChip, durationChoice === d && styles.durChipActive]}
                          onPress={() => setDurationChoice(d)}
                        >
                          <Text style={[styles.durChipText, durationChoice === d && { color: '#FFFFFF' }]}>{d}</Text>
                        </Pressable>
                      ))}
                    </View>

                    <TextInput
                      style={styles.input}
                      placeholder={isTeacher ? 'Note (default: Discussed on phone)' : 'Reason for rescheduling'}
                      placeholderTextColor="#94A3B8"
                      value={reason}
                      onChangeText={setReason}
                    />

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Pressable style={styles.cancelBtn} onPress={() => setMode('menu')}>
                        <Text style={styles.cancelText}>Back</Text>
                      </Pressable>
                      <Pressable style={[styles.saveBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void submit('reschedule')}>
                        <Text style={styles.saveText}>
                          {busy ? 'Saving...' : isTeacher ? 'Reschedule & Notify' : 'Send Request'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )
              : (
                  <>
                    {isOff
                      ? (
                          <>
                            <TextInput
                              style={styles.input}
                              placeholder="Optional note (e.g. covering absent day)"
                              placeholderTextColor="#94A3B8"
                              value={reason}
                              onChangeText={setReason}
                            />
                            <Pressable style={[styles.saveBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void submit('extra_class')}>
                              <Text style={styles.saveText}>
                                {busy ? 'Saving...' : isTeacher ? 'Schedule Extra Class & Notify' : 'Request Extra Class'}
                              </Text>
                            </Pressable>
                          </>
                        )
                      : (
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <Pressable style={[styles.markLeaveBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void submit('leave')}>
                              <Text style={styles.markLeaveBtnText}>Mark Leave</Text>
                            </Pressable>
                            <Pressable style={styles.saveBtn} onPress={() => setMode('reschedule')}>
                              <Text style={styles.saveText}>Reschedule</Text>
                            </Pressable>
                          </View>
                        )}
                  </>
                )}

          <Pressable style={styles.sheetDismissBtn} onPress={onClose}>
            <Text style={styles.sheetDismissText}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// eslint-disable-next-line max-lines-per-function
export function TodayTab({
  data,
  onReload,
}: {
  data: SmartTrackingOverview;
  onReload: () => Promise<void>;
}) {
  const isTeacher = data.role === 'teacher' || data.role === 'admin';
  const active = data.activeSession;
  const parsedSlot = React.useMemo(() => parseClassSlot(data.tuition.preferredSlot), [data.tuition.preferredSlot]);
  const scheduledDurationMin = parsedSlot?.durationMinutes ?? 60;
  const [clockNowMs, setClockNowMs] = React.useState(() => Date.now());
  React.useEffect(() => {
    const id = setInterval(() => setClockNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const nowMinutesOfDay = React.useMemo(() => {
    const d = new Date(clockNowMs);
    return d.getHours() * 60 + d.getMinutes();
  }, [clockNowMs]);
  const punchWindowLead = parsedSlot ? Math.max(5, parsedSlot.reminderMinutesBefore || 10) : 0;
  const punchUnlockMin = parsedSlot ? Math.max(0, parsedSlot.startMinutes - punchWindowLead) : 0;
  const isBeforePunchWindow = Boolean(parsedSlot && nowMinutesOfDay < punchUnlockMin);
  const [busy, setBusy] = React.useState(false);
  const [logOpen, setLogOpen] = React.useState(false);
  const [timingOpen, setTimingOpen] = React.useState(false);
  const [selectedDay, setSelectedDay] = React.useState<TimetableDayItem | null>(null);
  const [overviewSession, setOverviewSession] = React.useState<DailySessionItem | null>(null);
  const [monthOpen, setMonthOpen] = React.useState(false);
  const [showAllLogs, setShowAllLogs] = React.useState(false);
  const [topic, setTopic] = React.useState('');
  const [homework, setHomework] = React.useState('');
  const [focus, setFocus] = React.useState<'high' | 'medium' | 'needs_attention'>('high');
  const [remarks, setRemarks] = React.useState('');
  const [attachTitle, setAttachTitle] = React.useState('');
  const [attachUrl, setAttachUrl] = React.useState('');
  const [sttListening, setSttListening] = React.useState(false);
  const [sttLang, setSttLang] = React.useState<'en-IN' | 'hi-IN'>('en-IN');
  const [sttError, setSttError] = React.useState<string | null>(null);
  const sttBaseTextRef = React.useRef('');

  React.useEffect(() => {
    const mod = loadSpeechRecognition();
    if (!mod)
      return;
    const onResult = mod.addListener('result', (event: any) => {
      const transcript: string = event?.results?.[0]?.transcript ?? '';
      if (!transcript)
        return;
      const base = sttBaseTextRef.current;
      const combined = base ? `${base} ${transcript}` : transcript;
      setTopic(combined);
      if (event?.isFinal)
        sttBaseTextRef.current = combined;
    });
    const onEnd = mod.addListener('end', () => {
      setSttListening(false);
    });
    const onError = mod.addListener('error', (event: any) => {
      setSttListening(false);
      if (event?.error && event.error !== 'aborted' && event.error !== 'no-speech')
        setSttError('Could not hear clearly. Please try again.');
    });
    return () => {
      onResult.remove();
      onEnd.remove();
      onError.remove();
    };
  }, []);

  const stopDictation = React.useCallback(() => {
    const mod = loadSpeechRecognition();
    try {
      mod?.stop();
    }
    catch {
      // ignore if already stopped
    }
    setSttListening(false);
  }, []);

  const toggleDictation = async () => {
    setSttError(null);
    if (sttListening) {
      stopDictation();
      return;
    }
    const mod = loadSpeechRecognition();
    if (!mod) {
      setSttError('Voice dictation requires a rebuilt Android dev/EAS build.');
      showMessage({ message: 'Rebuild the Android app to enable mic dictation.', type: 'warning' });
      return;
    }
    try {
      const perm = await mod.requestPermissionsAsync();
      if (!perm?.granted) {
        setSttError('Microphone permission denied. Enable it in Settings to dictate.');
        return;
      }
      sttBaseTextRef.current = topic.trim();
      setSttListening(true);
      mod.start({ lang: sttLang, interimResults: true, continuous: true });
    }
    catch {
      setSttListening(false);
      setSttError('Unable to start microphone right now.');
    }
  };
  const [delayBusy, setDelayBusy] = React.useState<number | null>(null);
  const [delaySent, setDelaySent] = React.useState<number | null>(null);
  const [pendingDelayMin, setPendingDelayMin] = React.useState<10 | 15 | 20 | null>(null);
  const [confirmPunchInOpen, setConfirmPunchInOpen] = React.useState(false);
  const [linkModalOpen, setLinkModalOpen] = React.useState(false);
  const [todayOverrideLink, setTodayOverrideLink] = React.useState<string | null>(null);
  const isCompletedToday = data.todaySession?.status === 'completed';

  const sessionTodayLink = data.todaySession?.meetingLink || active?.meetingLink || null;
  const activeMeetingLink = todayOverrideLink || sessionTodayLink || data.tuition.defaultMeetingLink || null;
  const hasValidMeetingLink = Boolean(activeMeetingLink && isValidHttpsMeetingUrl(activeMeetingLink));
  const isUsingDefaultLink = !todayOverrideLink && !sessionTodayLink && Boolean(data.tuition.defaultMeetingLink);
  const isOnlineReady = hasValidMeetingLink || data.tuition.classMode === 'online' || active?.sessionMode === 'online';

  const handleStartOnlineClass = async () => {
    if (!activeMeetingLink || !isValidHttpsMeetingUrl(activeMeetingLink)) {
      setLinkModalOpen(true);
      return;
    }
    setBusy(true);
    try {
      const res = await checkInSession(data.tuition.id, {
        sessionMode: 'online',
        meetingLink: activeMeetingLink,
      });
      showMessage({ message: res.message || 'Online class started!', type: 'success' });
      void Linking.openURL(activeMeetingLink).catch(() => {
        showMessage({ message: 'Unable to open meeting link on this device.', type: 'danger' });
      });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const handleStartClass = async () => {
    setBusy(true);
    try {
      let coords: { latitude: number; longitude: number } | undefined;
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        }
      }
      catch {
        // GPS optional
      }
      const res = await checkInSession(data.tuition.id, coords);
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

  const handleEndClass = async () => {
    if (!active)
      return;
    setBusy(true);
    try {
      const attachments = attachUrl.trim()
        ? [{ title: attachTitle.trim() || 'Class Notes', url: attachUrl.trim(), kind: attachUrl.toLowerCase().includes('.pdf') ? 'pdf' as const : 'photo' as const }]
        : undefined;
      const res = await checkOutSession(data.tuition.id, active.id, {
        topicCovered: topic.trim(),
        homeworkAssigned: homework.trim(),
        focusLevel: focus,
        teacherRemarks: remarks.trim(),
        attachments,
      });
      showMessage({ message: res.message, type: 'success' });
      stopDictation();
      setSttError(null);
      setLogOpen(false);
      setTopic('');
      setHomework('');
      setRemarks('');
      setAttachTitle('');
      setAttachUrl('');
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusy(false);
    }
  };

  const handleDelayAlert = async (minutes: 10 | 15 | 20) => {
    setDelayBusy(minutes);
    try {
      const res = await sendDelayAlert(data.tuition.id, minutes);
      setDelaySent(minutes);
      showMessage({ message: res.message || `Sent +${minutes}m delay alert.`, type: 'success' });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setDelayBusy(null);
    }
  };

  const confirmDelayAlert = (minutes: 10 | 15 | 20) => {
    setPendingDelayMin(minutes);
  };

  const handlePickDay = (day: TimetableDayItem) => {
    const daySessions = data.sessions.filter(s => s.sessionDate === day.dateKey);
    const matched = daySessions.find(s => s.status === 'completed') ?? (day.status === 'completed' ? daySessions[0] : undefined);
    if (matched) {
      setOverviewSession(matched);
      return;
    }
    setSelectedDay(day);
  };

  const handleToggleHomework = async (session: DailySessionItem) => {
    try {
      await updateSessionHomework(data.tuition.id, session.id, { homeworkDone: !session.homeworkDone });
      await onReload();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  return (
    <View style={styles.stack}>
      {/* Alert banner only when exact class timing is not configured yet */}
      {!parsedSlot
        ? (
            <Pressable style={styles.timingAlertCard} onPress={() => setTimingOpen(true)}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.timingAlertTitle}>Class Timing Not Set</Text>
                <Text style={styles.timingAlertSub}>
                  Set exact start time & duration for 10-min reminders and timer.
                </Text>
              </View>
              <View style={styles.timingAlertBtn}>
                <Text style={styles.timingAlertBtnText}>Set Now</Text>
              </View>
            </Pressable>
          )
        : null}

      {/* Attendance Punch-Clock Card */}
      <View style={styles.heroCard}>
        <View style={styles.rowBetween}>
          <View style={{ gap: 1 }}>
            <Text style={styles.cardTitle}>
              {fmtNiceDate(data.todayKey)}
            </Text>
            <Text style={styles.attendanceSub}>Daily Class Attendance</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.badge, active ? styles.badgeLive : data.todaySession?.status === 'completed' ? styles.badgeDone : styles.badgeIdle]}>
              <View style={[styles.statusDot, { backgroundColor: active ? '#DC2626' : data.todaySession?.status === 'completed' ? '#16A34A' : '#94A3B8' }]} />
              <Text style={[styles.badgeText, active ? styles.textLive : data.todaySession?.status === 'completed' ? styles.textDone : styles.textIdle]}>
                {active ? (active.isLate ? `PUNCHED IN · +${active.lateMinutes}m` : 'PUNCHED IN') : (data.todaySession?.status === 'completed' ? 'COMPLETED' : 'NOT PUNCHED')}
              </Text>
            </View>
            {isTeacher && data.tuition.studentCoords
              ? (
                  <NavigateMapsIconButton
                    origin={data.tuition.teacherCoords}
                    destination={data.tuition.studentCoords}
                  />
                )
              : null}
          </View>
        </View>

        {parsedSlot
          ? (
              <View style={styles.slotRow}>
                <Text style={[styles.metaText, { flex: 1 }]}>
                  {`${parsedSlot.startLabel} – ${parsedSlot.endLabel} (${parsedSlot.durationLabel})${parsedSlot.reminderMinutesBefore > 0 ? ` · Reminder ${parsedSlot.reminderLabel}` : ' · No reminder'}`}
                </Text>
                <Pressable
                  style={styles.editSlotBtn}
                  onPress={() => setTimingOpen(true)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Edit class timing"
                >
                  <PencilIcon color="#0F766E" size={13} />
                </Pressable>
              </View>
            )
          : null}

        {/* 2-Column Punch-Clock Time Strip */}
        <View style={styles.punchGrid}>
          <View style={[styles.punchTile, Boolean(active?.checkInAt || data.todaySession?.checkInAt) && styles.punchTileIn]}>
            <Text style={styles.punchTileLabel}>CHECK IN</Text>
            <Text style={styles.punchTileTime}>
              {active?.checkInAt || data.todaySession?.checkInAt
                ? fmtTime(active?.checkInAt || data.todaySession?.checkInAt)
                : '--:--'}
            </Text>
          </View>
          <View style={[styles.punchTile, Boolean(data.todaySession?.checkOutAt) && styles.punchTileOut]}>
            <Text style={styles.punchTileLabel}>CHECK OUT</Text>
            <Text style={styles.punchTileTime}>
              {data.todaySession?.checkOutAt
                ? fmtTime(data.todaySession.checkOutAt)
                : '--:--'}
            </Text>
          </View>
        </View>

        <OnlineClassRow
          isTeacher={isTeacher}
          activeLink={activeMeetingLink}
          isDefaultLink={isUsingDefaultLink}
          onEditPress={() => setLinkModalOpen(true)}
        />

        {active
          ? (
              <View style={styles.liveBox}>
                <LiveClassTimer
                  checkInAt={active.checkInAt}
                  sessionId={active.id}
                  durationMinutes={scheduledDurationMin}
                  isTeacher={isTeacher}
                  studentName={data.tuition.studentName}
                />
                {isTeacher && hasValidMeetingLink
                  ? (
                      <Pressable
                        style={({ pressed }) => [styles.joinActiveBtn, pressed && { opacity: 0.9 }]}
                        onPress={() => {
                          if (activeMeetingLink)
                            void Linking.openURL(activeMeetingLink).catch(() => undefined);
                        }}
                      >
                        <VideoIcon color="#FFFFFF" size={17} />
                        <Text style={styles.joinActiveBtnText}>Join Class</Text>
                      </Pressable>
                    )
                  : null}
                {isTeacher
                  ? (
                      <Pressable style={({ pressed }) => [styles.endBtn, pressed && { opacity: 0.9 }]} onPress={() => setLogOpen(true)}>
                        <PunchOutIcon color="#FFFFFF" size={17} />
                        <Text style={styles.endBtnText}>Punch Out · End Class</Text>
                      </Pressable>
                    )
                  : <Text style={styles.parentNote}>Timer runs until tutor punches out. You will get an alert once class ends.</Text>}
              </View>
            )
          : isTeacher
            ? (
                <>
                  {isOnlineReady && !isCompletedToday
                    ? (
                        <Pressable
                          style={({ pressed }) => [
                            styles.onlineStartBtn,
                            busy && { opacity: 0.6 },
                            pressed && { opacity: 0.9 },
                          ]}
                          disabled={busy}
                          onPress={() => void handleStartOnlineClass()}
                        >
                          <VideoIcon color="#FFFFFF" size={18} />
                          <Text style={styles.onlineStartBtnText}>
                            {busy ? 'Starting...' : hasValidMeetingLink ? 'Start Online Class' : 'Set Link & Start Online Class'}
                          </Text>
                        </Pressable>
                      )
                    : null}
                  <Pressable
                    style={({ pressed }) => [
                      styles.startBtn,
                      isBeforePunchWindow && styles.startBtnLocked,
                      isCompletedToday && styles.startBtnCompleted,
                      busy && { opacity: 0.6 },
                      pressed && !isBeforePunchWindow && !isCompletedToday && { opacity: 0.92 },
                    ]}
                    disabled={busy || isBeforePunchWindow || isCompletedToday}
                    onPress={() => setConfirmPunchInOpen(true)}
                  >
                    <View style={styles.startBtnIconWrap}>
                      <PunchInIcon color={isCompletedToday ? '#15803D' : isBeforePunchWindow ? '#64748B' : '#FFFFFF'} size={18} />
                    </View>
                    <View style={styles.startBtnTextWrap}>
                      <Text style={[styles.startBtnText, isBeforePunchWindow && styles.startBtnTextLocked, isCompletedToday && styles.startBtnTextCompleted]}>
                        {busy
                          ? 'Punching In...'
                          : isCompletedToday
                            ? 'Today\'s Class Completed ✓'
                            : isBeforePunchWindow
                              ? `Punch In Locked · Opens ${formatMinutesLabel(punchUnlockMin)}`
                              : 'Punch In · Start Class'}
                      </Text>
                      <Text style={[styles.startBtnSub, isBeforePunchWindow && styles.startBtnSubLocked, isCompletedToday && styles.startBtnSubCompleted]}>
                        {isCompletedToday
                          ? 'Attendance & summary saved for today'
                          : isBeforePunchWindow
                            ? `Unlocks ${punchWindowLead} min before class to avoid accidental punch-in`
                            : 'Marks attendance & starts class timer'}
                      </Text>
                    </View>
                  </Pressable>
                  {!isCompletedToday
                    ? (
                        <View style={styles.delayRow}>
                          <Text style={styles.delayLabel}>{delaySent ? `Alert sent · +${delaySent}m` : 'Running late?'}</Text>
                          <View style={styles.delayChips}>
                            {([10, 15, 20] as const).map(m => (
                              <Pressable
                                key={m}
                                style={[styles.delayChip, delaySent === m && styles.delayChipActive, delayBusy !== null && { opacity: 0.6 }]}
                                disabled={delayBusy !== null}
                                onPress={() => confirmDelayAlert(m)}
                              >
                                <Text style={[styles.delayChipText, delaySent === m && styles.delayChipTextActive]}>
                                  {delayBusy === m ? '...' : delaySent === m ? `+${m}m ✓` : `+${m}m`}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      )
                    : null}
                </>
              )
            : (
                <Text style={styles.parentNote}>
                  {data.todaySession?.status === 'completed'
                    ? `Attendance marked (${data.todaySession.durationMinutes ?? 0} min) — see log below.`
                    : 'Waiting for tutor check-in. You will receive an instant alert.'}
                </Text>
              )}
      </View>

      {/* Interactive 7-Day Schedule — tap any day (including Sat/Sun) to schedule makeup/extra class or reschedule */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.cardTitle}>Next 7 Days</Text>
            <Text style={styles.cardSubHint}>Tap a day to mark leave or reschedule</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.monthViewBtn, pressed && { opacity: 0.7, transform: [{ scale: 0.96 }] }]}
            onPress={() => setMonthOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open monthly schedule calendar"
          >
            <CalendarIcon color="#0F766E" size={14} />
            <Text style={styles.monthViewBtnText}>Month</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 4 }}>
          {data.timetable.map((d) => {
            const activeReqs = (data.scheduleRequests ?? []).filter(r => r.status !== 'rejected');
            const isLeave = activeReqs.find(r => r.requestType === 'leave' && r.requestedDate === d.dateKey);
            const movedAway = activeReqs.find(r => r.requestType === 'reschedule' && r.originalDate === d.dateKey);
            const movedHere = activeReqs.find(r => (r.requestType === 'reschedule' || r.requestType === 'extra_class') && r.requestedDate === d.dateKey);
            const isExtendedClass = Boolean(movedHere && d.isClassDay);
            const isOffDayResched = Boolean(movedHere && !d.isClassDay);
            return (
              <Pressable
                key={d.dateKey}
                onPress={() => handlePickDay(d)}
                style={({ pressed }) => [
                  styles.dayChip,
                  d.isToday && styles.dayChipToday,
                  d.status === 'completed' && styles.dayChipDone,
                  !d.isClassDay && !movedHere && !isLeave && styles.dayChipOff,
                  movedAway && styles.dayChipMoved,
                  isOffDayResched && styles.dayChipResched,
                  isExtendedClass && styles.dayChipExtended,
                  isLeave && styles.dayChipLeave,
                  pressed && { opacity: 0.75 },
                ]}
              >
                {isExtendedClass ? <View style={styles.splitBottomBand} pointerEvents="none" /> : null}
                <Text style={[styles.dayLbl, d.isToday && !isLeave && { color: '#0F766E' }, isLeave && { color: '#B91C1C' }]}>{d.dayLabel}</Text>
                <Text style={[styles.dayDate, isLeave && { color: '#991B1B' }]}>{d.dateKey.slice(8)}</Text>
                <Text
                  style={[
                    styles.dayStatus,
                    d.status === 'completed' && { color: '#15803D', fontWeight: '800' },
                    !d.isClassDay && !movedHere && !isLeave && { color: '#64748B' },
                    movedAway && { color: '#B45309', fontWeight: '800' },
                    (isOffDayResched || isExtendedClass) && { color: '#3730A3', fontWeight: '800' },
                    isLeave && { color: '#B91C1C', fontWeight: '800' },
                  ]}
                >
                  {d.status === 'completed'
                    ? '✓'
                    : d.status === 'in_progress'
                      ? 'LIVE'
                      : isLeave
                        ? 'Leave'
                        : movedAway
                          ? 'Moved'
                          : isExtendedClass
                            ? 'Ext +'
                            : isOffDayResched
                              ? 'Resched'
                              : d.isClassDay
                                ? 'Class'
                                : '+ Add'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} />
            <Text style={styles.legendText}>Done</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} />
            <Text style={styles.legendText}>Leave</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
            <Text style={styles.legendText}>Moved</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#6366F1' }]} />
            <Text style={styles.legendText}>Resched</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#94A3B8' }]} />
            <Text style={styles.legendText}>Off</Text>
          </View>
        </View>
      </View>

      {/* Clean Last Class Overview (tap any completed day in calendar for full notes) */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>{showAllLogs ? 'All Class Overviews' : 'Last Class Overview'}</Text>
          {data.sessions.length > 1
            ? (
                <Pressable onPress={() => setShowAllLogs(v => !v)}>
                  <Text style={styles.viewAllLink}>{showAllLogs ? 'Show latest' : `History (${data.sessions.length})`}</Text>
                </Pressable>
              )
            : null}
        </View>
        {data.sessions.length === 0
          ? <Text style={styles.emptyText}>No classes completed yet. Tap a completed day in the calendar to view class notes.</Text>
          : (showAllLogs ? data.sessions : data.sessions.slice(0, 1)).map((s) => {
              const focusMeta = FOCUS_OPTIONS.find(f => f.key === s.focusLevel);
              const durationText = s.durationMinutes ? ` · ${s.durationMinutes} min` : '';
              return (
                <Pressable
                  key={s.id}
                  style={({ pressed }) => [styles.overviewCard, pressed && { opacity: 0.85 }]}
                  onPress={() => setOverviewSession(s)}
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={styles.overviewDate}>{fmtNiceDate(s.sessionDate)}</Text>
                      <Text style={styles.overviewTime}>
                        {`${fmtTime(s.checkInAt)}${s.checkOutAt ? ` – ${fmtTime(s.checkOutAt)}` : ' · In progress'}${durationText}`}
                      </Text>
                    </View>
                    {focusMeta
                      ? (
                          <View style={[styles.pill, { backgroundColor: focusMeta.bg }]}>
                            <Text style={[styles.pillText, { color: focusMeta.color }]}>{focusMeta.label}</Text>
                          </View>
                        )
                      : null}
                  </View>
                  {s.topicCovered
                    ? (
                        <Text style={styles.overviewSummary} numberOfLines={showAllLogs ? 2 : 3}>
                          {s.topicCovered}
                        </Text>
                      )
                    : (
                        <Text style={styles.overviewEmptyNote}>No class notes added yet.</Text>
                      )}
                  <View style={styles.rowBetween}>
                    <Text style={styles.overviewTapHint}>Tap to view full class overview ›</Text>
                    <ListenButton text={buildSessionSpeechText(s)} compact />
                  </View>
                </Pressable>
              );
            })}
      </View>

      {/* Class Overview Modal (opened from completed calendar day or Last Class Overview card) */}
      <Modal
        visible={overviewSession !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setOverviewSession(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setOverviewSession(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            {overviewSession
              ? (() => {
                  const focusMeta = FOCUS_OPTIONS.find(f => f.key === overviewSession.focusLevel);
                  const isDone = overviewSession.status === 'completed';
                  return (
                    <>
                      <View style={styles.rowBetween}>
                        <View style={{ gap: 2 }}>
                          <Text style={styles.modalTitle}>{fmtNiceDate(overviewSession.sessionDate)}</Text>
                          <Text style={styles.overviewTime}>
                            {`${fmtTime(overviewSession.checkInAt)}${overviewSession.checkOutAt ? ` – ${fmtTime(overviewSession.checkOutAt)}` : ' · In progress'}${overviewSession.durationMinutes ? ` · ${overviewSession.durationMinutes} min` : ''}`}
                          </Text>
                        </View>
                        <View style={[styles.ovStatusBadge, isDone && styles.ovStatusBadgeDone]}>
                          <Text style={[styles.ovStatusText, isDone && { color: '#15803D' }]}>
                            {isDone ? 'Completed ✓' : 'Live'}
                          </Text>
                        </View>
                      </View>

                      {focusMeta
                        ? (
                            <View style={styles.ovMetaRow}>
                              <Text style={styles.ovMetaLabel}>Student Focus</Text>
                              <View style={[styles.pill, { backgroundColor: focusMeta.bg }]}>
                                <Text style={[styles.pillText, { color: focusMeta.color }]}>{focusMeta.label}</Text>
                              </View>
                            </View>
                          )
                        : null}

                      <View style={styles.ovNotesBox}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.ovMetaLabel}>Class Summary</Text>
                          <ListenButton text={buildSessionSpeechText(overviewSession)} compact />
                        </View>
                        <Text style={styles.ovNotesText}>
                          {overviewSession.topicCovered?.trim() || 'No summary notes recorded for this class.'}
                        </Text>
                      </View>

                      {overviewSession.teacherRemarks?.trim()
                        ? (
                            <View style={styles.ovNotesBox}>
                              <Text style={styles.ovMetaLabel}>Remarks</Text>
                              <Text style={styles.ovNotesText}>{overviewSession.teacherRemarks.trim()}</Text>
                            </View>
                          )
                        : null}

                      {overviewSession.homeworkAssigned?.trim()
                        ? (
                            <View style={styles.hwRow}>
                              <Text style={[styles.sessionHw, overviewSession.homeworkDone && { textDecorationLine: 'line-through', color: '#94A3B8' }]}>
                                {`Homework: ${overviewSession.homeworkAssigned}`}
                              </Text>
                              <Pressable
                                style={[styles.hwBtn, overviewSession.homeworkDone && styles.hwBtnDone]}
                                onPress={() => void handleToggleHomework(overviewSession)}
                              >
                                <Text style={[styles.hwBtnText, overviewSession.homeworkDone && { color: '#15803D' }]}>
                                  {overviewSession.homeworkDone ? 'Done ✓' : 'Pending'}
                                </Text>
                              </Pressable>
                            </View>
                          )
                        : null}

                      {Array.isArray(overviewSession.attachments) && overviewSession.attachments.length > 0
                        ? (
                            <View style={styles.attachRow}>
                              {overviewSession.attachments.map((att, idx) => (
                                <Pressable key={`${overviewSession.id}-${idx}`} style={styles.attachChip} onPress={() => att.url && void Linking.openURL(att.url)}>
                                  <Text style={styles.attachText}>
                                    📎
                                    {att.title}
                                  </Text>
                                </Pressable>
                              ))}
                            </View>
                          )
                        : null}

                      <Pressable style={styles.ovCloseBtn} onPress={() => setOverviewSession(null)}>
                        <Text style={styles.ovCloseText}>Close</Text>
                      </Pressable>
                    </>
                  );
                })()
              : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Custom Themed Punch-In Confirmation Modal */}
      <Modal
        visible={confirmPunchInOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmPunchInOpen(false)}
      >
        <Pressable style={styles.delayModalBackdrop} onPress={() => setConfirmPunchInOpen(false)}>
          <Pressable style={styles.delayModalCard} onPress={() => {}}>
            <View style={styles.delayModalBadge}>
              <Text style={styles.delayModalBadgeText}>Punch In</Text>
            </View>
            <Text style={styles.delayModalTitle}>Start Today&apos;s Class?</Text>
            <Text style={styles.delayModalBody}>
              {`Mark attendance for ${data.tuition.studentName || 'this student'} and start the class timer now?`}
            </Text>
            <View style={styles.delayModalActions}>
              <Pressable
                style={({ pressed }) => [styles.delayModalCancelBtn, pressed && { opacity: 0.8 }]}
                onPress={() => setConfirmPunchInOpen(false)}
              >
                <Text style={styles.delayModalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.delayModalConfirmBtn, (pressed || busy) && { opacity: 0.85 }]}
                disabled={busy}
                onPress={() => {
                  setConfirmPunchInOpen(false);
                  void handleStartClass();
                }}
              >
                <Text style={styles.delayModalConfirmText}>{busy ? 'Starting...' : 'Start Class'}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Custom Themed Running Late Confirmation Modal */}
      <Modal
        visible={pendingDelayMin !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingDelayMin(null)}
      >
        <Pressable style={styles.delayModalBackdrop} onPress={() => setPendingDelayMin(null)}>
          <Pressable style={styles.delayModalCard} onPress={() => {}}>
            <View style={styles.delayModalBadge}>
              <Text style={styles.delayModalBadgeText}>{`+${pendingDelayMin ?? 10}m`}</Text>
            </View>
            <Text style={styles.delayModalTitle}>Send Running Late Alert?</Text>
            <Text style={styles.delayModalBody}>
              {`Notify ${data.tuition.studentName || 'Parent/Student'} that you are running ${pendingDelayMin ?? 10} minutes late for today's class?`}
            </Text>
            <View style={styles.delayModalActions}>
              <Pressable
                style={({ pressed }) => [styles.delayModalCancelBtn, pressed && { opacity: 0.8 }]}
                onPress={() => setPendingDelayMin(null)}
              >
                <Text style={styles.delayModalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.delayModalConfirmBtn, (pressed || delayBusy !== null) && { opacity: 0.85 }]}
                disabled={delayBusy !== null}
                onPress={() => {
                  const mins = pendingDelayMin;
                  setPendingDelayMin(null);
                  if (mins)
                    void handleDelayAlert(mins);
                }}
              >
                <Text style={styles.delayModalConfirmText}>{`Send +${pendingDelayMin ?? 10}m`}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Post-Class 30-sec Log Modal */}
      <Modal
        visible={logOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          stopDictation();
          setSttError(null);
          setLogOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>End Class & Daily Log</Text>
              <View style={styles.langToggleRow}>
                {([
                  { key: 'en-IN', label: 'EN' },
                  { key: 'hi-IN', label: 'हिंदी' },
                ] as const).map(opt => (
                  <Pressable
                    key={opt.key}
                    style={[styles.langChip, sttLang === opt.key && styles.langChipActive]}
                    onPress={() => setSttLang(opt.key)}
                    accessibilityRole="button"
                    accessibilityLabel={`Dictation language ${opt.label}`}
                  >
                    <Text style={[styles.langChipText, sttLang === opt.key && styles.langChipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={[styles.summaryBox, sttListening && styles.summaryBoxActive]}>
              <TextInput
                style={styles.summaryInput}
                multiline
                textAlignVertical="top"
                placeholder="Tap the mic and speak today's class summary, homework, and remarks..."
                placeholderTextColor="#94A3B8"
                value={topic}
                onChangeText={setTopic}
              />
              <View style={styles.summaryFooter}>
                <Text
                  style={[
                    styles.summaryHint,
                    sttListening && { color: '#338A84', fontWeight: '700' },
                    Boolean(sttError) && { color: '#DC2626', fontWeight: '600' },
                  ]}
                  numberOfLines={1}
                >
                  {sttListening
                    ? 'Listening... tap mic to stop'
                    : sttError || 'Tap mic to dictate or type here'}
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.summaryMicBtn, sttListening && styles.summaryMicBtnActive, pressed && { opacity: 0.85 }]}
                  onPress={() => void toggleDictation()}
                  accessibilityRole="button"
                  accessibilityLabel={sttListening ? 'Stop voice dictation' : 'Start voice dictation'}
                >
                  <MicIcon color={sttListening ? '#FFFFFF' : '#338A84'} size={17} />
                  <Text style={[styles.summaryMicText, sttListening && { color: '#FFFFFF' }]}>
                    {sttListening ? 'Stop' : 'Speak'}
                  </Text>
                </Pressable>
              </View>
            </View>
            <Text style={styles.label}>Student Focus</Text>
            <View style={styles.focusRow}>
              {FOCUS_OPTIONS.map(opt => (
                <Pressable
                  key={opt.key}
                  style={[styles.focusPill, { backgroundColor: focus === opt.key ? opt.bg : '#F1F5F9', borderColor: focus === opt.key ? opt.color : 'transparent' }]}
                  onPress={() => setFocus(opt.key)}
                >
                  <Text style={[styles.focusText, { color: focus === opt.key ? opt.color : '#64748B' }]}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => {
                  stopDictation();
                  setSttError(null);
                  setLogOpen(false);
                }}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.saveBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void handleEndClass()}>
                <Text style={styles.saveText}>{busy ? 'Saving...' : 'Complete Class'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ClassTimingModal
        visible={timingOpen}
        demoRequestId={data.tuition.id}
        initialSlot={data.tuition.preferredSlot}
        onSaved={onReload}
        onClose={() => setTimingOpen(false)}
      />

      <DayScheduleModal
        day={selectedDay}
        isTeacher={isTeacher}
        demoRequestId={data.tuition.id}
        defaultSlot={data.tuition.preferredSlot}
        scheduleRequests={data.scheduleRequests ?? []}
        onSaved={onReload}
        onClose={() => setSelectedDay(null)}
      />

      <MonthlyScheduleCalendarModal
        visible={monthOpen}
        todayKey={data.todayKey}
        defaultSlot={data.tuition.preferredSlot}
        sessions={data.sessions}
        scheduleRequests={data.scheduleRequests ?? []}
        onPickDay={handlePickDay}
        onClose={() => setMonthOpen(false)}
      />

      <OnlineClassLinkModal
        visible={linkModalOpen}
        demoRequestId={data.tuition.id}
        initialLink={activeMeetingLink}
        onSavedTodayLink={setTodayOverrideLink}
        onSaved={onReload}
        onClose={() => setLinkModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  timingAlertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 13,
  },
  timingAlertTitle: { fontSize: 13, fontWeight: '800', color: '#B45309' },
  timingAlertSub: { fontSize: 11.5, color: '#78350F', lineHeight: 16 },
  timingAlertBtn: {
    backgroundColor: '#D97706',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  timingAlertBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  heroCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: '#99F6E4', gap: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  metaText: { fontSize: 12, color: '#64748B' },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editSlotBtn: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  timerRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#CCFBF1' },
  timerDigits: { fontSize: 22, fontWeight: '800', color: '#0F766E', fontVariant: ['tabular-nums'] },
  timerMeta: { fontSize: 12, fontWeight: '600', color: '#475569' },
  overdueAlert: { backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 7 },
  overdueAlertText: { fontSize: 11.5, fontWeight: '700', color: '#92400E', lineHeight: 16 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  badgeLive: { backgroundColor: '#FEE2E2' },
  badgeDone: { backgroundColor: '#DCFCE7' },
  badgeIdle: { backgroundColor: '#F1F5F9' },
  badgeText: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.3 },
  textLive: { color: '#B91C1C' },
  textDone: { color: '#15803D' },
  textIdle: { color: '#475569' },
  attendanceSub: { fontSize: 11.5, color: '#64748B', fontWeight: '500' },
  punchGrid: { flexDirection: 'row', gap: 8 },
  punchTile: { flex: 1, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, gap: 2 },
  punchTileIn: { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' },
  punchTileOut: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  punchTileLabel: { fontSize: 9.5, fontWeight: '700', color: '#64748B', letterSpacing: 0.5 },
  punchTileTime: { fontSize: 15, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] },
  liveBox: { gap: 8 },
  liveTime: { fontSize: 13, fontWeight: '700', color: '#0F766E' },
  startBtn: { flexDirection: 'row', gap: 12, backgroundColor: '#0F766E', borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  startBtnIconWrap: { flexShrink: 0, width: 22, alignItems: 'center', justifyContent: 'center' },
  startBtnTextWrap: { flex: 1, alignItems: 'flex-start', gap: 2 },
  startBtnLocked: { backgroundColor: '#E2E8F0', elevation: 0, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 18 },
  startBtnCompleted: { backgroundColor: '#DCFCE7', elevation: 0, borderWidth: 1, borderColor: '#86EFAC', paddingHorizontal: 18 },
  startBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  startBtnTextLocked: { color: '#475569', fontSize: 13.5 },
  startBtnTextCompleted: { color: '#15803D', fontSize: 14 },
  startBtnSub: { color: '#CCFBF1', fontSize: 10.5, fontWeight: '600' },
  startBtnSubLocked: { color: '#64748B' },
  startBtnSubCompleted: { color: '#166534' },
  endBtn: { flexDirection: 'row', gap: 8, backgroundColor: '#DC2626', borderRadius: 14, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  endBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  onlineStartBtn: { flexDirection: 'row', gap: 8, backgroundColor: '#338A84', borderRadius: 14, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  onlineStartBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  joinActiveBtn: { flexDirection: 'row', gap: 8, backgroundColor: '#338A84', borderRadius: 12, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' },
  joinActiveBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  parentNote: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  dayChip: { width: 58, borderRadius: 12, paddingVertical: 8, alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', gap: 2, overflow: 'hidden', position: 'relative' },
  dayChipToday: { borderColor: '#0D9488', borderWidth: 2, backgroundColor: '#F0FDFA' },
  dayChipDone: { backgroundColor: '#DCFCE7', borderColor: '#4ADE80', borderStyle: 'solid' },
  dayChipOff: { borderStyle: 'dashed', borderColor: '#CBD5E1', backgroundColor: '#F1F5F9' },
  dayChipMoved: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B', borderStyle: 'solid' },
  dayChipResched: { backgroundColor: '#E0E7FF', borderColor: '#6366F1', borderStyle: 'solid' },
  dayChipExtended: { backgroundColor: '#F8FAFC', borderColor: '#6366F1', borderStyle: 'solid' },
  splitBottomBand: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%', backgroundColor: '#E0E7FF' },
  dayChipLeave: { backgroundColor: '#FEE2E2', borderColor: '#DC2626', borderStyle: 'solid' },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 4, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 10, fontWeight: '600', color: '#64748B' },
  detailCard: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, padding: 13, gap: 9 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  detailLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  detailValue: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  detailBadge: { backgroundColor: '#E0E7FF', borderWidth: 1, borderColor: '#818CF8', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  detailBadgeLeave: { backgroundColor: '#FEE2E2', borderColor: '#DC2626' },
  detailBadgeText: { fontSize: 11, fontWeight: '800', color: '#3730A3' },
  reschedKindTrack: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 10, padding: 3, gap: 3 },
  reschedKindPill: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  reschedKindPillActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  reschedKindText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  reschedKindTextActive: { color: '#0F766E', fontWeight: '800' },
  reschedBanner: { backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE', borderRadius: 9, paddingHorizontal: 10, paddingVertical: 6 },
  reschedBannerText: { fontSize: 11.5, fontWeight: '700', color: '#3730A3' },
  targetDateChip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center' },
  targetDateChipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  targetDateText: { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },
  targetWeekendTag: { fontSize: 9.5, fontWeight: '700', color: '#6366F1' },
  durChipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  durChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  durChipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  durChipText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  tapHint: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  cardSubHint: { fontSize: 11, fontWeight: '500', color: '#64748B' },
  monthViewBtn: { flexDirection: 'row', gap: 5, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  monthViewBtnText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  viewAllLink: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  sheetDismissBtn: { paddingVertical: 8, alignItems: 'center' },
  sheetDismissText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  dayLbl: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  dayDate: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  dayStatus: { fontSize: 9.5, fontWeight: '700', color: '#475569' },
  emptyText: { fontSize: 12.5, color: '#64748B', paddingVertical: 6 },
  sessionRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', gap: 5 },
  sessionDate: { fontSize: 12, fontWeight: '700', color: '#334155' },
  sessionTopic: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  hwRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sessionHw: { flex: 1, fontSize: 12.5, color: '#475569' },
  hwBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#FEF3C7' },
  hwBtnDone: { backgroundColor: '#DCFCE7' },
  hwBtnText: { fontSize: 10.5, fontWeight: '800', color: '#B45309' },
  attachRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  attachChip: { backgroundColor: '#EFF6FF', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  attachText: { fontSize: 11, fontWeight: '700', color: '#1D4ED8' },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillText: { fontSize: 10, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, gap: 10 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: '#0F172A' },
  label: { fontSize: 12, fontWeight: '700', color: '#475569' },
  focusRow: { flexDirection: 'row', gap: 8 },
  focusPill: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
  focusText: { fontSize: 11.5, fontWeight: '800' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  cancelText: { fontWeight: '700', color: '#475569' },
  markLeaveBtn: { flex: 1, backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  markLeaveBtnText: { fontWeight: '800', color: '#B91C1C' },
  saveBtn: { flex: 2, backgroundColor: '#0D9488', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  saveText: { fontWeight: '800', color: '#FFFFFF' },
  delayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 2 },
  delayLabel: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  delayChips: { flexDirection: 'row', gap: 6 },
  delayChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FDBA74' },
  delayChipActive: { backgroundColor: '#DCFCE7', borderColor: '#4ADE80' },
  delayChipText: { fontSize: 11, fontWeight: '800', color: '#C2410C' },
  delayChipTextActive: { color: '#15803D' },
  langToggleRow: { flexDirection: 'row', gap: 4, backgroundColor: '#F1F5F9', borderRadius: 999, padding: 2 },
  langChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  langChipActive: { backgroundColor: '#338A84' },
  langChipText: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  langChipTextActive: { color: '#FFFFFF' },
  summaryBox: { borderWidth: 1.5, borderColor: '#CBD5E1', borderRadius: 14, backgroundColor: '#F8FAFC', overflow: 'hidden' },
  summaryBoxActive: { borderColor: '#338A84', backgroundColor: '#F0FDFA' },
  summaryInput: { minHeight: 132, maxHeight: 220, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8, fontSize: 14.5, lineHeight: 21, color: '#0F172A' },
  summaryFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  summaryHint: { flex: 1, fontSize: 11.5, color: '#64748B' },
  summaryMicBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#338A84', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  summaryMicBtnActive: { backgroundColor: '#338A84', borderColor: '#338A84' },
  summaryMicText: { fontSize: 12, fontWeight: '800', color: '#338A84' },
  delayModalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.52)', justifyContent: 'center', padding: 22 },
  delayModalCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, gap: 10, alignItems: 'center', borderWidth: 1, borderColor: '#CCFBF1', elevation: 6 },
  delayModalBadge: { backgroundColor: '#F0FDFA', borderWidth: 1.5, borderColor: '#338A84', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  delayModalBadgeText: { fontSize: 14, fontWeight: '800', color: '#0F766E' },
  delayModalTitle: { fontSize: 16.5, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  delayModalBody: { fontSize: 13, lineHeight: 19, color: '#475569', textAlign: 'center' },
  delayModalActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 6 },
  delayModalCancelBtn: { flex: 1, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  delayModalCancelText: { fontSize: 13.5, fontWeight: '700', color: '#475569' },
  delayModalConfirmBtn: { flex: 1.3, backgroundColor: '#338A84', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  delayModalConfirmText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  overviewCard: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 12, gap: 6, marginTop: 2 },
  overviewDate: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  overviewTime: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  overviewSummary: { fontSize: 13, lineHeight: 19, color: '#334155', fontWeight: '500' },
  overviewEmptyNote: { fontSize: 12.5, color: '#94A3B8', fontStyle: 'italic' },
  overviewTapHint: { fontSize: 11, fontWeight: '700', color: '#338A84', paddingTop: 2 },
  ovStatusBadge: { backgroundColor: '#FEE2E2', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  ovStatusBadgeDone: { backgroundColor: '#DCFCE7' },
  ovStatusText: { fontSize: 11, fontWeight: '800', color: '#B91C1C' },
  ovMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  ovMetaLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.4 },
  ovNotesBox: { backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 12, gap: 5 },
  ovNotesText: { fontSize: 13.5, lineHeight: 20, color: '#0F172A', fontWeight: '500' },
  ovCloseBtn: { backgroundColor: '#338A84', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  ovCloseText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
