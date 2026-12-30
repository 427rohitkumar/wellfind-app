import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Close } from '@/components/ui/icons';
import { getErrorMessage } from '@/lib/api/client';
import { updateSmartTrackingEntitlement } from './api';

export type ParsedClassSlot = {
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  reminderMinutesBefore: number;
  startLabel: string;
  endLabel: string;
  durationLabel: string;
  reminderLabel: string;
};

const START_TIME_OPTIONS = [
  360, // 6:00 AM
  420, // 7:00 AM
  480, // 8:00 AM
  960, // 4:00 PM
  1020, // 5:00 PM
  1080, // 6:00 PM
  1110, // 6:30 PM
  1140, // 7:00 PM
  1200, // 8:00 PM
];

function splitTimeParts(totalMin: number): { hour12: number; minute: number; period: 'AM' | 'PM' } {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const minute = norm % 60;
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

function joinTimeParts(hour12: number, minute: number, period: 'AM' | 'PM'): number {
  const hBase = hour12 % 12;
  const h24 = period === 'PM' ? hBase + 12 : hBase;
  return h24 * 60 + minute;
}

function ManualTimePicker({
  startMin,
  onChange,
}: {
  startMin: number;
  onChange: (nextMin: number) => void;
}) {
  const { hour12, minute, period } = splitTimeParts(startMin);

  const stepHour = (delta: number) => {
    const nextH = ((hour12 - 1 + delta + 12) % 12) + 1;
    onChange(joinTimeParts(nextH, minute, period));
  };
  const stepMinute = (delta: number) => {
    const nextM = (minute + delta + 60) % 60;
    onChange(joinTimeParts(hour12, nextM, period));
  };
  const setPeriod = (next: 'AM' | 'PM') => onChange(joinTimeParts(hour12, minute, next));

  return (
    <View style={styles.manualBox}>
      <View style={styles.stepperCol}>
        <Text style={styles.stepperLbl}>HOUR</Text>
        <View style={styles.stepperRow}>
          <Pressable style={styles.stepBtn} onPress={() => stepHour(-1)}>
            <Text style={styles.stepBtnText}>−</Text>
          </Pressable>
          <Text style={styles.stepVal}>{String(hour12).padStart(2, '0')}</Text>
          <Pressable style={styles.stepBtn} onPress={() => stepHour(1)}>
            <Text style={styles.stepBtnText}>+</Text>
          </Pressable>
        </View>
      </View>

      <Text style={styles.colonText}>:</Text>

      <View style={styles.stepperCol}>
        <Text style={styles.stepperLbl}>MIN</Text>
        <View style={styles.stepperRow}>
          <Pressable style={styles.stepBtn} onPress={() => stepMinute(-5)}>
            <Text style={styles.stepBtnText}>−</Text>
          </Pressable>
          <Text style={styles.stepVal}>{String(minute).padStart(2, '0')}</Text>
          <Pressable style={styles.stepBtn} onPress={() => stepMinute(5)}>
            <Text style={styles.stepBtnText}>+</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.ampmCol}>
        <Pressable style={[styles.ampmBtn, period === 'AM' && styles.ampmBtnActive]} onPress={() => setPeriod('AM')}>
          <Text style={[styles.ampmText, period === 'AM' && styles.ampmTextActive]}>AM</Text>
        </Pressable>
        <Pressable style={[styles.ampmBtn, period === 'PM' && styles.ampmBtnActive]} onPress={() => setPeriod('PM')}>
          <Text style={[styles.ampmText, period === 'PM' && styles.ampmTextActive]}>PM</Text>
        </Pressable>
      </View>
    </View>
  );
}

const DURATION_OPTIONS = [60, 90, 120, 150]; // 1h, 1.5h, 2h, 2.5h + Custom
const REMINDER_OPTIONS = [5, 10, 15, 30, 0]; // 0 = No alert

export function formatMinutesLabel(totalMin: number): string {
  const normalized = ((totalMin % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDurationLabel(durationMin: number): string {
  const hrs = durationMin / 60;
  return Number.isInteger(hrs) ? `${hrs} hr` : `${hrs.toFixed(1)} hr`;
}

export function formatClassSlot(startMinutes: number, durationMinutes: number, reminderMinutesBefore = 10): string {
  const endMinutes = startMinutes + durationMinutes;
  const base = `${formatMinutesLabel(startMinutes)} – ${formatMinutesLabel(endMinutes)} (${formatDurationLabel(durationMinutes)})`;
  if (reminderMinutesBefore === 0)
    return `${base} · No alert`;
  if (reminderMinutesBefore === 10)
    return base;
  return `${base} · ${reminderMinutesBefore}m before`;
}

function toMinutes(hStr: string, mStr: string | undefined, ampmRaw: string | undefined): number | null {
  let h = Number(hStr);
  const m = Number(mStr ?? 0);
  const ampm = (ampmRaw ?? '').toLowerCase();
  if (!Number.isFinite(h) || !Number.isFinite(m) || m > 59 || h > 23)
    return null;
  if (ampm === 'pm' && h < 12)
    h += 12;
  if (ampm === 'am' && h === 12)
    h = 0;
  return h * 60 + m;
}

export function parseClassSlot(raw?: string | null): ParsedClassSlot | null {
  const text = String(raw ?? '').trim();
  if (!text)
    return null;
  const times = Array.from(text.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/gi));
  if (times.length === 0)
    return null;
  const startMinutes = toMinutes(times[0][1], times[0][2], times[0][3]);
  if (startMinutes === null)
    return null;

  let durationMinutes = 60;
  if (times.length >= 2) {
    const endParsed = toMinutes(times[1][1], times[1][2], times[1][3]);
    if (endParsed !== null) {
      const diff = endParsed > startMinutes ? endParsed - startMinutes : endParsed + 1440 - startMinutes;
      if (diff >= 30 && diff <= 360)
        durationMinutes = diff;
    }
  }
  else {
    const durMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:hr|hour)/i);
    if (durMatch)
      durationMinutes = Math.round(Number(durMatch[1]) * 60);
  }

  let reminderMinutesBefore = 10;
  if (/no\s*alert/i.test(text)) {
    reminderMinutesBefore = 0;
  }
  else {
    const remMatch = text.match(/(\d+)\s*m(?:in)?\s*before/i);
    if (remMatch)
      reminderMinutesBefore = Math.max(0, Math.min(120, Number(remMatch[1])));
  }

  const endMinutes = startMinutes + durationMinutes;
  return {
    startMinutes,
    endMinutes,
    durationMinutes,
    reminderMinutesBefore,
    startLabel: formatMinutesLabel(startMinutes),
    endLabel: formatMinutesLabel(endMinutes),
    durationLabel: formatDurationLabel(durationMinutes),
    reminderLabel: reminderMinutesBefore > 0 ? formatMinutesLabel(startMinutes - reminderMinutesBefore) : 'Off',
  };
}

export function ClassTimingModal({
  visible,
  demoRequestId,
  initialSlot,
  onSaved,
  onClose,
}: {
  visible: boolean;
  demoRequestId: number;
  initialSlot?: string | null;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const parsed = React.useMemo(() => parseClassSlot(initialSlot), [initialSlot]);
  const [startMin, setStartMin] = React.useState(parsed?.startMinutes ?? 1020); // default 5:00 PM
  const [durationMin, setDurationMin] = React.useState(parsed?.durationMinutes ?? 60); // default 1 hr
  const [customMode, setCustomMode] = React.useState(() =>
    parsed ? !DURATION_OPTIONS.includes(parsed.durationMinutes) : false,
  );
  const [customHrs, setCustomHrs] = React.useState(() =>
    parsed && !DURATION_OPTIONS.includes(parsed.durationMinutes)
      ? String(Math.round((parsed.durationMinutes / 60) * 10) / 10)
      : '3',
  );
  const [customTimeMode, setCustomTimeMode] = React.useState(() =>
    parsed ? !START_TIME_OPTIONS.includes(parsed.startMinutes) : false,
  );
  const [reminderMin, setReminderMin] = React.useState(parsed?.reminderMinutesBefore ?? 10);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!visible)
      return;
    const p = parseClassSlot(initialSlot);
    if (p) {
      setStartMin(p.startMinutes);
      setDurationMin(p.durationMinutes);
      setReminderMin(p.reminderMinutesBefore);
      setCustomTimeMode(!START_TIME_OPTIONS.includes(p.startMinutes));
      const isCustom = !DURATION_OPTIONS.includes(p.durationMinutes);
      setCustomMode(isCustom);
      if (isCustom)
        setCustomHrs(String(Math.round((p.durationMinutes / 60) * 10) / 10));
    }
  }, [visible, initialSlot]);

  const handleCustomChange = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    setCustomHrs(cleaned);
    const hrs = Number.parseFloat(cleaned);
    if (Number.isFinite(hrs) && hrs >= 0.5 && hrs <= 6)
      setDurationMin(Math.round(hrs * 60));
  };

  const previewSlot = formatClassSlot(startMin, durationMin, reminderMin);
  const reminderLabel = reminderMin > 0 ? formatMinutesLabel(startMin - reminderMin) : null;

  const handleSave = async () => {
    setBusy(true);
    try {
      const res = await updateSmartTrackingEntitlement(demoRequestId, 'set_class_timing', {
        preferredSlot: previewSlot,
      });
      showMessage({ message: res.message, type: 'success' });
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.title}>Set Class Timing</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Close color="#64748B" size={18} />
            </Pressable>
          </View>

          <View style={styles.previewBox}>
            <Text style={styles.previewRange}>{`${formatMinutesLabel(startMin)} – ${formatMinutesLabel(startMin + durationMin)} (${formatDurationLabel(durationMin)})`}</Text>
            <Text style={styles.previewSub}>
              {reminderLabel
                ? `Start reminder at ${reminderLabel} (${reminderMin} min before)`
                : 'Start reminder disabled'}
            </Text>
          </View>

          <Text style={styles.label}>Duration</Text>
          <View style={styles.chipRow}>
            {DURATION_OPTIONS.map(d => (
              <Pressable
                key={d}
                style={[styles.chip, !customMode && durationMin === d && styles.chipActive]}
                onPress={() => {
                  setCustomMode(false);
                  setDurationMin(d);
                }}
              >
                <Text style={[styles.chipText, !customMode && durationMin === d && styles.chipTextActive]}>
                  {formatDurationLabel(d)}
                </Text>
              </Pressable>
            ))}
            <Pressable
              style={[styles.chip, customMode && styles.chipActive]}
              onPress={() => {
                setCustomMode(true);
                const hrs = Number.parseFloat(customHrs);
                if (Number.isFinite(hrs) && hrs >= 0.5 && hrs <= 6)
                  setDurationMin(Math.round(hrs * 60));
              }}
            >
              <Text style={[styles.chipText, customMode && styles.chipTextActive]}>Custom</Text>
            </Pressable>
          </View>
          {customMode
            ? (
                <View style={styles.customRow}>
                  <TextInput
                    style={styles.customInput}
                    value={customHrs}
                    onChangeText={handleCustomChange}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 3.5"
                    placeholderTextColor="#94A3B8"
                    maxLength={4}
                  />
                  <Text style={styles.customHint}>hours (0.5 – 6 hr)</Text>
                </View>
              )
            : null}

          <Text style={styles.label}>Start Time</Text>
          <View style={styles.chipRow}>
            {START_TIME_OPTIONS.map(m => (
              <Pressable
                key={m}
                style={[styles.timeChip, !customTimeMode && startMin === m && styles.chipActive]}
                onPress={() => {
                  setCustomTimeMode(false);
                  setStartMin(m);
                }}
              >
                <Text style={[styles.chipText, !customTimeMode && startMin === m && styles.chipTextActive]}>
                  {formatMinutesLabel(m)}
                </Text>
              </Pressable>
            ))}
            <Pressable
              style={[styles.timeChip, styles.otherChip, customTimeMode && styles.chipActive]}
              onPress={() => setCustomTimeMode(true)}
            >
              <Text style={[styles.chipText, customTimeMode && styles.chipTextActive]}>Other</Text>
            </Pressable>
          </View>
          {customTimeMode ? <ManualTimePicker startMin={startMin} onChange={setStartMin} /> : null}

          <Text style={styles.label}>Remind Me Before</Text>
          <View style={styles.chipRow}>
            {REMINDER_OPTIONS.map(r => (
              <Pressable
                key={r}
                style={[styles.chip, reminderMin === r && styles.chipActive]}
                onPress={() => setReminderMin(r)}
              >
                <Text style={[styles.chipText, reminderMin === r && styles.chipTextActive]}>
                  {r === 0 ? 'Off' : `${r} min`}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable style={[styles.saveBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => void handleSave()}>
            <Text style={styles.saveBtnText}>{busy ? 'Saving...' : 'Save Timing'}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  previewBox: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 12,
    padding: 12,
    gap: 3,
    alignItems: 'center',
  },
  previewRange: { fontSize: 16, fontWeight: '800', color: '#0F766E' },
  previewSub: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timeChip: {
    width: '31%',
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  saveBtn: { backgroundColor: '#0F766E', borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  customInput: {
    width: 96,
    borderWidth: 1,
    borderColor: '#99F6E4',
    backgroundColor: '#F0FDFA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F766E',
  },
  customHint: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  otherChip: { borderStyle: 'dashed', borderColor: '#94A3B8' },
  manualBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  stepperCol: { alignItems: 'center', gap: 4 },
  stepperLbl: { fontSize: 9.5, fontWeight: '700', color: '#64748B', letterSpacing: 0.5 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  stepVal: { fontSize: 18, fontWeight: '800', color: '#0F766E', minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  colonText: { fontSize: 18, fontWeight: '800', color: '#64748B', marginTop: 14 },
  ampmCol: { gap: 4, marginTop: 12 },
  ampmBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 7, backgroundColor: '#E2E8F0', alignItems: 'center' },
  ampmBtnActive: { backgroundColor: '#0F766E' },
  ampmText: { fontSize: 10.5, fontWeight: '800', color: '#475569' },
  ampmTextActive: { color: '#FFFFFF' },
});
