import type {
  TeacherOnboardingProfile,
  TeachingModeType,
  TeachingScheduleType,
} from '../onboarding/api';
import type { FeeMatrixMap } from '../onboarding/components/class-fee-matrix';
import * as React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Close, Lock, UserRound } from '@/components/ui/icons';
import { SearchableDropdown } from '@/features/onboarding/components/searchable-select';
import {
  AVAILABILITY_OPTIONS,
  BOARD_OPTIONS,
  CLASS_OPTIONS,
  EXPERIENCE_OPTIONS,
  QUALIFICATION_OPTIONS,
  SUBJECT_OPTIONS,
  TEACHING_SCHEDULE_OPTIONS,
} from '@/features/onboarding/constants';
import { getErrorMessage } from '@/lib/api/client';

import { saveTeacherOnboarding } from '../onboarding/api';
import { ClassFeeMatrixCard, feeMatrixKey } from '../onboarding/components/class-fee-matrix';

const CLASS_QUICK_GROUPS = [
  { label: 'Nursery – UKG', items: ['Nursery', 'LKG', 'UKG'] },
  { label: 'Class 1 – 5', items: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
  { label: 'Class 6 – 10', items: ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'] },
];

const TEACHING_MODES: ReadonlyArray<{ key: TeachingModeType; label: string; hint: string }> = [
  { key: 'offline', label: 'Offline Only', hint: 'Home tuition visits' },
  { key: 'online', label: 'Online Only', hint: 'Meet / Zoom classes' },
  { key: 'both', label: 'Both', hint: 'Online + Offline' },
];

function splitCsv(val?: string | null): string[] {
  if (!val)
    return [];
  return val.split(',').map(s => s.trim()).filter(Boolean);
}

function SheetShell({
  visible,
  title,
  subtitle,
  saving,
  saveLabel = 'Save Changes',
  dark = true,
  onClose,
  onSave,
  hideFooter = false,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  saving?: boolean;
  saveLabel?: string;
  dark?: boolean;
  onClose: () => void;
  onSave?: () => void;
  hideFooter?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, dark ? styles.sheetDark : styles.sheetLight]}>
          <View style={[styles.grabber, dark && styles.grabberDark]} />
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text style={[styles.title, dark && styles.titleDark]}>{title}</Text>
              {subtitle ? <Text style={[styles.subtitle, dark && styles.subtitleDark]}>{subtitle}</Text> : null}
            </View>
            <Pressable
              style={[styles.closeBtn, dark && styles.closeBtnDark]}
              onPress={onClose}
              hitSlop={8}
            >
              <Close size={16} color={dark ? '#CBD5E1' : '#475569'} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {children}
          </ScrollView>

          {!hideFooter && onSave
            ? (
                <View style={styles.footer}>
                  <Pressable
                    style={[styles.cancelBtn, dark && styles.cancelBtnDark]}
                    disabled={saving}
                    onPress={onClose}
                  >
                    <Text style={[styles.cancelText, dark && styles.cancelTextDark]}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.saveBtn, dark && styles.saveBtnDark, saving && styles.disabledBtn]}
                    disabled={saving}
                    onPress={onSave}
                  >
                    <Text style={[styles.saveText, dark && styles.saveTextDark]}>
                      {saving ? 'Saving...' : saveLabel}
                    </Text>
                  </Pressable>
                </View>
              )
            : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

async function savePartialProfile(args: {
  profile: TeacherOnboardingProfile;
  patch: Partial<TeacherOnboardingProfile>;
  successMsg: string;
  onSaved: (next: TeacherOnboardingProfile) => void;
  onClose: () => void;
}) {
  const payload: TeacherOnboardingProfile = { ...args.profile, ...args.patch };
  const res = await saveTeacherOnboarding(payload);
  args.onSaved(res.profile ?? payload);
  showMessage({ message: args.successMsg, type: 'success' });
  args.onClose();
}

export function BasicInfoModal({
  visible,
  initialName,
  initialGender,
  phone,
  email,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  initialName: string;
  initialGender: string;
  phone: string;
  email: string;
  saving: boolean;
  onClose: () => void;
  onSave: (name: string, gender: string) => void;
}) {
  const [name, setName] = React.useState(initialName);
  const [gender, setGender] = React.useState(initialGender || 'male');

  return (
    <SheetShell
      visible={visible}
      title="Basic Info"
      subtitle="Shown to parents when they view your profile"
      saving={saving}
      onClose={onClose}
      onSave={() => onSave(name.trim(), gender)}
    >
      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Full Name *</Text>
        <View style={styles.underlineRow}>
          <UserRound size={18} color="#8E9EB8" />
          <TextInput
            style={styles.underlineInput}
            value={name}
            onChangeText={setName}
            placeholder="Enter your full name"
            placeholderTextColor="#64748B"
          />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Mobile Number (OTP Verified)</Text>
        <View style={styles.lockedDarkRow}>
          <Lock size={15} color="#35D0BA" />
          <Text style={styles.lockedDarkText}>{phone || 'Not linked'}</Text>
          <Text style={styles.verifiedTag}>Verified</Text>
        </View>
      </View>

      {email && !email.includes('@phone.')
        ? (
            <View style={styles.readonlyDarkRow}>
              <Text style={styles.readonlyDarkLabel}>Email</Text>
              <Text style={styles.readonlyDarkVal}>{email}</Text>
            </View>
          )
        : null}

      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Gender</Text>
        <View style={styles.radioRow}>
          {(['male', 'female', 'other'] as const).map((g) => {
            const active = gender === g;
            return (
              <Pressable key={g} style={styles.radioItem} onPress={() => setGender(g)}>
                <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                  {active ? <View style={styles.radioInner} /> : null}
                </View>
                <Text style={styles.radioLabel}>{g.charAt(0).toUpperCase() + g.slice(1)}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SheetShell>
  );
}

export function BioHighlightModal({
  visible,
  profile,
  onClose,
  onSaved,
}: {
  visible: boolean;
  profile: TeacherOnboardingProfile;
  onClose: () => void;
  onSaved: (next: TeacherOnboardingProfile) => void;
}) {
  const [highlight, setHighlight] = React.useState(profile.teachingHighlight || '');
  const [videoUrl, setVideoUrl] = React.useState(profile.sampleVideoUrl || '');
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await savePartialProfile({
        profile,
        patch: { teachingHighlight: highlight.trim(), sampleVideoUrl: videoUrl.trim() },
        successMsg: 'Bio & intro updated!',
        onSaved,
        onClose,
      });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      visible={visible}
      title="Bio & Intro Video"
      subtitle="Stand out to parents looking for a tutor"
      saving={saving}
      onClose={onClose}
      onSave={() => void handleSave()}
    >
      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Teaching Highlight / Short Bio</Text>
        <TextInput
          style={styles.darkTextArea}
          value={highlight}
          onChangeText={setHighlight}
          placeholder="e.g. Focused on concept clarity & board exam prep"
          placeholderTextColor="#64748B"
          multiline
          textAlignVertical="top"
        />
      </View>
      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Sample Teaching Video URL (optional)</Text>
        <TextInput
          style={styles.underlineInputBox}
          value={videoUrl}
          onChangeText={setVideoUrl}
          placeholder="https://youtube.com/..."
          placeholderTextColor="#64748B"
          keyboardType="url"
          autoCapitalize="none"
        />
      </View>
    </SheetShell>
  );
}

export function QualificationModal({
  visible,
  profile,
  onClose,
  onSaved,
}: {
  visible: boolean;
  profile: TeacherOnboardingProfile;
  onClose: () => void;
  onSaved: (next: TeacherOnboardingProfile) => void;
}) {
  const [qualification, setQualification] = React.useState(profile.qualification || '');
  const [experienceYears, setExperienceYears] = React.useState(profile.experienceYears || '');
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    if (!qualification || !experienceYears) {
      showMessage({ message: 'Please select qualification and experience.', type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await savePartialProfile({
        profile,
        patch: { qualification, experienceYears },
        successMsg: 'Qualification & experience updated!',
        onSaved,
        onClose,
      });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      visible={visible}
      title="Qualification & Experience"
      subtitle="Select from the same options as onboarding"
      saving={saving}
      onClose={onClose}
      onSave={() => void handleSave()}
    >
      <SearchableDropdown
        label="Highest Qualification *"
        placeholder="Select your highest qualification"
        options={QUALIFICATION_OPTIONS}
        value={qualification}
        onChange={setQualification}
      />

      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>
          Teaching Experience
          <Text style={styles.asterisk}> *</Text>
        </Text>
        <View style={styles.gridWrap}>
          {EXPERIENCE_OPTIONS.map((opt) => {
            const active = experienceYears === opt;
            return (
              <Pressable
                key={opt}
                style={[styles.optionCard, active && styles.optionCardActive]}
                onPress={() => setExperienceYears(opt)}
              >
                <Text style={[styles.optionCardText, active && styles.optionCardTextActive]}>
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SheetShell>
  );
}

export function SubjectsClassesModal({
  visible,
  profile,
  onClose,
  onSaved,
}: {
  visible: boolean;
  profile: TeacherOnboardingProfile;
  onClose: () => void;
  onSaved: (next: TeacherOnboardingProfile) => void;
}) {
  const [subjects, setSubjects] = React.useState<string[]>(() => splitCsv(profile.primarySubject));
  const [classes, setClasses] = React.useState<string[]>(() => splitCsv(profile.classLevels));
  const [boards, setBoards] = React.useState<string[]>(() => {
    const arr = splitCsv(profile.boards);
    return arr.length > 0 ? arr : ['CBSE'];
  });
  const [saving, setSaving] = React.useState(false);

  const toggleBoard = (board: string) => {
    setBoards(prev => (prev.includes(board) ? prev.filter(b => b !== board) : [...prev, board]));
  };

  const handleSave = async () => {
    if (subjects.length === 0 || classes.length === 0 || boards.length === 0) {
      showMessage({ message: 'Select at least one subject, class, and board.', type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await savePartialProfile({
        profile,
        patch: {
          primarySubject: subjects.join(', '),
          classLevels: classes.join(', '),
          boards: boards.join(', '),
        },
        successMsg: 'Subjects, classes & boards updated!',
        onSaved,
        onClose,
      });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      visible={visible}
      title="Subjects, Classes & Boards"
      subtitle="Pick from dropdowns — no manual typing needed"
      saving={saving}
      onClose={onClose}
      onSave={() => void handleSave()}
    >
      <SearchableDropdown
        label="Subjects You Teach *"
        placeholder="Select All Subjects or specific subjects"
        options={SUBJECT_OPTIONS}
        value={subjects}
        multi
        onChange={setSubjects}
      />

      <SearchableDropdown
        label="Classes You Teach *"
        placeholder="Select classes (e.g. Class 1 – 5)"
        options={CLASS_OPTIONS}
        value={classes}
        multi
        quickGroups={CLASS_QUICK_GROUPS}
        onChange={setClasses}
      />

      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>
          Boards
          <Text style={styles.asterisk}> *</Text>
        </Text>
        <View style={styles.gridWrap}>
          {BOARD_OPTIONS.map((b) => {
            const active = boards.includes(b);
            return (
              <Pressable
                key={b}
                style={[styles.optionCard, active && styles.optionCardActive]}
                onPress={() => toggleBoard(b)}
              >
                <Text style={[styles.optionCardText, active && styles.optionCardTextActive]}>
                  {b}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SheetShell>
  );
}

export function ModeScheduleModal({
  visible,
  profile,
  onClose,
  onSaved,
}: {
  visible: boolean;
  profile: TeacherOnboardingProfile;
  onClose: () => void;
  onSaved: (next: TeacherOnboardingProfile) => void;
}) {
  const [mode, setMode] = React.useState<TeachingModeType>(profile.teachingMode || 'offline');
  const [schedule, setSchedule] = React.useState<TeachingScheduleType>(profile.teachingSchedule || 'mon_sat');
  const [timing, setTiming] = React.useState(profile.availability || AVAILABILITY_OPTIONS[0]);
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await savePartialProfile({
        profile,
        patch: { teachingMode: mode, teachingSchedule: schedule, availability: timing },
        successMsg: 'Mode & schedule updated!',
        onSaved,
        onClose,
      });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      visible={visible}
      title="Mode & Schedule"
      subtitle="Select how and when you teach"
      saving={saving}
      onClose={onClose}
      onSave={() => void handleSave()}
    >
      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Teaching Mode</Text>
        <View style={styles.gridWrap}>
          {TEACHING_MODES.map((m) => {
            const active = mode === m.key;
            return (
              <Pressable
                key={m.key}
                style={[styles.modeCard, active && styles.optionCardActive]}
                onPress={() => setMode(m.key)}
              >
                <Text style={[styles.optionCardText, active && styles.optionCardTextActive]}>{m.label}</Text>
                <Text style={styles.modeHint}>{m.hint}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Weekly Schedule</Text>
        <View style={styles.gridWrap}>
          {TEACHING_SCHEDULE_OPTIONS.map((opt) => {
            const active = schedule === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.optionCard, active && styles.optionCardActive]}
                onPress={() => setSchedule(opt.key)}
              >
                <Text style={[styles.optionCardText, active && styles.optionCardTextActive]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.darkLabel}>Preferred Timing</Text>
        <View style={styles.gridWrap}>
          {AVAILABILITY_OPTIONS.map((opt) => {
            const active = timing === opt;
            return (
              <Pressable
                key={opt}
                style={[styles.optionCard, active && styles.optionCardActive]}
                onPress={() => setTiming(opt)}
              >
                <Text style={[styles.optionCardText, active && styles.optionCardTextActive]}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SheetShell>
  );
}

export function ClassFeesModal({
  visible,
  profile,
  onClose,
  onSaved,
}: {
  visible: boolean;
  profile: TeacherOnboardingProfile;
  onClose: () => void;
  onSaved: (next: TeacherOnboardingProfile) => void;
}) {
  const classes = React.useMemo(() => splitCsv(profile.classLevels), [profile.classLevels]);
  const boards = React.useMemo(() => splitCsv(profile.boards), [profile.boards]);
  const [feeMatrix, setFeeMatrix] = React.useState<FeeMatrixMap>(() => {
    const map: FeeMatrixMap = {};
    if (Array.isArray(profile.classFeeMatrix)) {
      for (const row of profile.classFeeMatrix) {
        if (row.studentClass && row.board && row.monthlyFee > 0) {
          map[feeMatrixKey(row.studentClass, row.board)] = String(row.monthlyFee);
        }
      }
    }
    return map;
  });
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    const classFeeMatrix = [];
    for (const cls of classes) {
      for (const brd of boards) {
        const feeVal = Number(feeMatrix[feeMatrixKey(cls, brd)]);
        if (Number.isFinite(feeVal) && feeVal > 0) {
          classFeeMatrix.push({ studentClass: cls, board: brd, monthlyFee: feeVal });
        }
      }
    }
    setSaving(true);
    try {
      await savePartialProfile({
        profile,
        patch: { classFeeMatrix },
        successMsg: 'Monthly fees updated!',
        onSaved,
        onClose,
      });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <SheetShell
      visible={visible}
      title="Monthly Tuition Fees"
      subtitle="Auto-built from your selected classes & boards"
      saving={saving}
      onClose={onClose}
      onSave={() => void handleSave()}
    >
      <ClassFeeMatrixCard
        classes={classes}
        boards={boards}
        fees={feeMatrix}
        onChange={setFeeMatrix}
        defaultSchedule={profile.teachingSchedule || 'mon_sat'}
      />
    </SheetShell>
  );
}

export function SimpleInfoSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <SheetShell visible={visible} title={title} subtitle={subtitle} dark={false} onClose={onClose} hideFooter>
      {children}
    </SheetShell>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 15, 29, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingBottom: 22,
    paddingTop: 10,
    gap: 12,
  },
  sheetDark: { backgroundColor: '#101D36', borderTopWidth: 1, borderTopColor: '#2B416D' },
  sheetLight: { backgroundColor: '#FFFFFF' },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 999, backgroundColor: '#CBD5E1', marginBottom: 4 },
  grabberDark: { backgroundColor: '#334155' },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  headText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  titleDark: { color: '#FFFFFF' },
  subtitle: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  subtitleDark: { color: '#94A3B8' },
  closeBtn: { width: 32, height: 32, borderRadius: 999, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  closeBtnDark: { backgroundColor: '#1E2F50' },
  body: { gap: 16, paddingBottom: 10 },
  fieldGroup: { gap: 8 },
  darkLabel: { fontSize: 12.5, fontWeight: '700', color: '#CBD5E1' },
  asterisk: { color: '#F87171' },
  underlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingVertical: 8,
  },
  underlineInput: { flex: 1, fontSize: 15, color: '#FFFFFF', fontWeight: '600', paddingVertical: 2 },
  underlineInputBox: {
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingVertical: 9,
    fontSize: 14,
    color: '#FFFFFF',
  },
  darkTextArea: {
    backgroundColor: '#152544',
    borderWidth: 1,
    borderColor: '#2B416D',
    borderRadius: 12,
    padding: 12,
    minHeight: 88,
    fontSize: 14,
    color: '#FFFFFF',
  },
  lockedDarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingVertical: 10,
  },
  lockedDarkText: { flex: 1, fontSize: 14, fontWeight: '700', color: '#94A3B8' },
  verifiedTag: { fontSize: 11, fontWeight: '800', color: '#35D0BA', backgroundColor: '#0E4C53', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  readonlyDarkRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#1E2F50' },
  readonlyDarkLabel: { fontSize: 12.5, color: '#94A3B8', fontWeight: '600' },
  readonlyDarkVal: { fontSize: 12.5, color: '#E2E8F0', fontWeight: '700' },
  radioRow: { flexDirection: 'row', gap: 18, paddingTop: 2 },
  radioItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  radioOuter: { width: 18, height: 18, borderRadius: 999, borderWidth: 2, borderColor: '#64748B', alignItems: 'center', justifyContent: 'center' },
  radioOuterActive: { borderColor: '#35D0BA' },
  radioInner: { width: 9, height: 9, borderRadius: 999, backgroundColor: '#35D0BA' },
  radioLabel: { fontSize: 13.5, fontWeight: '600', color: '#E2E8F0' },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionCard: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: '#152544',
  },
  modeCard: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: '#152544',
    minWidth: '30%',
    flexGrow: 1,
  },
  optionCardActive: { borderColor: '#35D0BA', backgroundColor: '#0E4C53' },
  optionCardText: { fontSize: 12.5, fontWeight: '700', color: '#CBD5E1' },
  optionCardTextActive: { color: '#35D0BA' },
  modeHint: { fontSize: 10.5, color: '#94A3B8', marginTop: 2 },
  footer: { flexDirection: 'row', gap: 10, paddingTop: 6 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  cancelBtnDark: { borderColor: '#334155', backgroundColor: '#152544' },
  cancelText: { fontSize: 13.5, fontWeight: '700', color: '#475569' },
  cancelTextDark: { color: '#CBD5E1' },
  saveBtn: { flex: 1.5, backgroundColor: '#0D9488', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  saveBtnDark: { backgroundColor: '#35D0BA' },
  disabledBtn: { opacity: 0.6 },
  saveText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  saveTextDark: { color: '#081426' },
});
