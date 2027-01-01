/* eslint-disable max-lines-per-function */
import type { TeachingModeType, TeachingScheduleType } from './api';
import type { ClassScheduleMap, FeeMatrixMap } from './components/class-fee-matrix';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArrowLeft, ArrowRight, Mail, Smartphone, UserRound } from '@/components/ui/icons';
import { signOut, useAuthStore } from '@/features/auth/use-auth-store';
import { SearchableDropdown } from '@/features/onboarding/components/searchable-select';
import {
  AVAILABILITY_OPTIONS,
  BOARD_OPTIONS,
  BUDGET_OPTIONS,
  CLASS_OPTIONS,
  EXPERIENCE_OPTIONS,
  QUALIFICATION_OPTIONS,
  SUBJECT_OPTIONS,
  TEACHING_SCHEDULE_OPTIONS,
} from '@/features/onboarding/constants';
import { getErrorMessage } from '@/lib/api/client';
import { fetchTeacherOnboarding, saveTeacherOnboarding } from './api';
import { ClassFeeMatrixCard, feeMatrixKey } from './components/class-fee-matrix';
import { LocationStepView } from './components/location-step-view';

const STEPS = [
  { key: 'personal', short: 'Personal Info', title: 'Personal Information', subtitle: 'Your basic contact and profile details.' },
  { key: 'academic', short: 'Academic Info', title: 'Academic & Subjects', subtitle: 'Qualification, experience, classes, and boards you teach.' },
  { key: 'other', short: 'Fees & Timing', title: 'Fees & Timing', subtitle: 'Set your weekly schedule and class & board-wise monthly fees.' },
  { key: 'location', short: 'Location', title: 'Current Live Location', subtitle: 'Capture your live GPS location so nearby parents can find you.' },
] as const;

const TEACHING_MODE_OPTIONS: ReadonlyArray<{ key: TeachingModeType; label: string; hint: string }> = [
  { key: 'offline', label: 'Offline Only', hint: 'Home tuition visits' },
  { key: 'online', label: 'Online Only', hint: 'Meet / Zoom classes' },
  { key: 'both', label: 'Both (Online + Offline)', hint: 'Flexible mode' },
];

const CLASS_QUICK_GROUPS = [
  { label: 'Nursery – UKG', items: ['Nursery', 'LKG', 'UKG'] },
  { label: 'Class 1 – 5', items: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
  { label: 'Class 6 – 10', items: ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'] },
];

function DarkChipGroup({
  options,
  selected,
  multi = false,
  onSelect,
}: {
  options: readonly string[];
  selected: string | string[];
  multi?: boolean;
  onSelect: (val: any) => void;
}) {
  const arr = Array.isArray(selected) ? selected : [selected];
  const toggle = (opt: string) => {
    if (!multi) {
      onSelect(opt);
      return;
    }
    onSelect(arr.includes(opt) ? arr.filter(i => i !== opt) : [...arr, opt]);
  };
  return (
    <View style={styles.chipWrap}>
      {options.map((opt) => {
        const active = arr.includes(opt);
        return (
          <Pressable
            key={opt}
            style={[styles.darkChip, active && styles.darkChipActive]}
            onPress={() => toggle(opt)}
          >
            <Text style={[styles.darkChipText, active && styles.darkChipTextActive]}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function StepperHeader({ step }: { step: number }) {
  return (
    <View style={styles.topHeader}>
      <View style={styles.stepperRow}>
        {STEPS.map((s, idx) => {
          const done = idx < step;
          const active = idx === step;
          return (
            <React.Fragment key={s.key}>
              <View style={styles.stepItem}>
                <View style={[styles.stepCircle, (active || done) && styles.stepCircleActive]}>
                  <Text style={[styles.stepNum, (active || done) && styles.stepNumActive]}>
                    {done ? '✓' : String(idx + 1)}
                  </Text>
                </View>
                <Text style={[styles.stepLabel, active && styles.stepLabelActive]} numberOfLines={1}>
                  {s.short}
                </Text>
              </View>
              {idx < STEPS.length - 1 && (
                <View style={[styles.stepLine, done && styles.stepLineActive]} />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

export function TeacherOnboardingScreen({ onComplete }: { onComplete?: () => void } = {}) {
  const user = useAuthStore.use.user();
  const [step, setStep] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);

  const [name, setName] = React.useState(user?.name || '');
  const [email, setEmail] = React.useState(user?.email?.includes('@phone.') ? '' : (user?.email || ''));
  const [mobile, setMobile] = React.useState(user?.phone || '');
  const [gender, setGender] = React.useState<'male' | 'female' | 'other'>('male');

  const [qualification, setQualification] = React.useState('');
  const [experienceYears, setExperienceYears] = React.useState('');
  const [subjects, setSubjects] = React.useState<string[]>([]);
  const [classes, setClasses] = React.useState<string[]>([]);
  const [boards, setBoards] = React.useState<string[]>(['CBSE']);

  const [availability, setAvailability] = React.useState('Flexible');
  const [teachingSchedule, setTeachingSchedule] = React.useState<TeachingScheduleType>('mon_sat');
  const [teachingMode, setTeachingMode] = React.useState<TeachingModeType>('offline');
  const [classSchedules, setClassSchedules] = React.useState<ClassScheduleMap>({});
  const [feeMatrix, setFeeMatrix] = React.useState<FeeMatrixMap>({});
  const [sampleVideoUrl, setSampleVideoUrl] = React.useState('');
  const [teachingHighlight, setTeachingHighlight] = React.useState('');
  const [expectedMonthlyFee] = React.useState<string>(BUDGET_OPTIONS[0]);
  const [notes, setNotes] = React.useState('');

  const [location, setLocation] = React.useState<{
    locality: string;
    latitude: string;
    longitude: string;
    locationAddress: string;
    addressLabel?: string;
  }>({
    locality: '',
    latitude: '',
    longitude: '',
    locationAddress: '',
    addressLabel: 'Home',
  });
  const [radiusKm, setRadiusKm] = React.useState('0.5');

  React.useEffect(() => {
    let active = true;
    fetchTeacherOnboarding()
      .then((profile) => {
        if (!active || !profile)
          return;
        if (profile.name)
          setName(profile.name);
        if (profile.email && !profile.email.includes('@phone.'))
          setEmail(profile.email);
        if (profile.mobile)
          setMobile(profile.mobile);
        if (profile.gender)
          setGender(profile.gender);
        if (profile.qualification)
          setQualification(profile.qualification);
        if (profile.experienceYears)
          setExperienceYears(profile.experienceYears);
        if (profile.primarySubject)
          setSubjects(profile.primarySubject.split(',').map(s => s.trim()).filter(Boolean));
        if (profile.classLevels)
          setClasses(profile.classLevels.split(',').map(s => s.trim()).filter(Boolean));
        if (profile.boards)
          setBoards(profile.boards.split(',').map(s => s.trim()).filter(Boolean));
        if (profile.availability)
          setAvailability(profile.availability);
        if (profile.teachingSchedule)
          setTeachingSchedule(profile.teachingSchedule);
        if (profile.teachingMode === 'online' || profile.teachingMode === 'both' || profile.teachingMode === 'offline')
          setTeachingMode(profile.teachingMode);
        if (Array.isArray(profile.classFeeMatrix) && profile.classFeeMatrix.length > 0) {
          const map: FeeMatrixMap = {};
          for (const row of profile.classFeeMatrix) {
            if (row.studentClass && row.board && row.monthlyFee > 0) {
              map[feeMatrixKey(row.studentClass, row.board)] = String(row.monthlyFee);
            }
          }
          setFeeMatrix(map);
        }
        if (profile.sampleVideoUrl)
          setSampleVideoUrl(profile.sampleVideoUrl);
        if (profile.teachingHighlight)
          setTeachingHighlight(profile.teachingHighlight);
        if (profile.locality || profile.latitude || profile.longitude) {
          setLocation({
            locality: profile.locality || '',
            latitude: profile.latitude != null ? String(profile.latitude) : '',
            longitude: profile.longitude != null ? String(profile.longitude) : '',
            locationAddress: profile.locationAddress || '',
          });
        }
        if (profile.serviceRadiusKm)
          setRadiusKm(String(profile.serviceRadiusKm));
        if (profile.applicantNotes)
          setNotes(profile.applicantNotes);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const canNext = React.useMemo(() => {
    if (step === 0) {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
      return name.trim().length >= 2 && mobile.trim().length >= 10 && emailOk;
    }
    if (step === 1) {
      return Boolean(qualification) && Boolean(experienceYears) && subjects.length > 0 && classes.length > 0 && boards.length > 0;
    }
    if (step === 2)
      return Boolean(teachingSchedule);
    const latOk = location.latitude.trim() !== '' && Number.isFinite(Number(location.latitude));
    const lngOk = location.longitude.trim() !== '' && Number.isFinite(Number(location.longitude));
    return Boolean(location.locality.trim()) && latOk && lngOk;
  }, [step, name, mobile, email, qualification, experienceYears, subjects, classes, boards.length, teachingSchedule, location.locality, location.latitude, location.longitude]);

  const handleNext = async () => {
    if (step < STEPS.length - 1) {
      setStep(prev => prev + 1);
      return;
    }
    setSubmitting(true);
    try {
      const latNum = Number(location.latitude);
      const lngNum = Number(location.longitude);
      const classFeeMatrix = [];
      for (const cls of classes) {
        for (const brd of boards) {
          const feeVal = Number(feeMatrix[feeMatrixKey(cls, brd)]);
          if (Number.isFinite(feeVal) && feeVal > 0) {
            classFeeMatrix.push({ studentClass: cls, board: brd, monthlyFee: feeVal });
          }
        }
      }
      await saveTeacherOnboarding({
        name: name.trim(),
        email: email.trim() || user?.email,
        mobile: mobile.trim(),
        gender,
        qualification,
        experienceYears,
        primarySubject: subjects.join(', '),
        classLevels: classes.join(', '),
        boards: boards.join(', '),
        availability,
        expectedMonthlyFee,
        teachingSchedule,
        teachingMode,
        classFeeMatrix,
        sampleVideoUrl: sampleVideoUrl.trim() || undefined,
        teachingHighlight: teachingHighlight.trim() || undefined,
        locality: location.locality.trim(),
        latitude: Number.isFinite(latNum) && location.latitude.trim() ? latNum : null,
        longitude: Number.isFinite(lngNum) && location.longitude.trim() ? lngNum : null,
        locationAddress: location.addressLabel
          ? `[${location.addressLabel}] ${location.locationAddress.trim()}`.trim()
          : location.locationAddress.trim(),
        serviceRadiusKm: Number(radiusKm) || 5,
        applicantNotes: notes.trim(),
      });
      showMessage({ message: 'Onboarding saved! Activate your plan on Dashboard.', type: 'success' });
      if (onComplete)
        onComplete();
      else
        setStep(0);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setSubmitting(false);
    }
  };

  const current = STEPS[step];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" backgroundColor="#101D36" />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <StepperHeader step={step} />

        {step === 3
          ? (
              <LocationStepView
                location={location}
                radiusKm={radiusKm}
                radiusTitle={teachingMode === 'online' ? 'Home-Visit Distance (Optional for Online)' : undefined}
                submitting={submitting}
                onLocationChange={setLocation}
                onRadiusChange={setRadiusKm}
                onBack={() => setStep(2)}
                onComplete={() => void handleNext()}
              />
            )
          : (
              <>
                <ScrollView
                  style={styles.flex}
                  contentContainerStyle={styles.body}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <Text style={styles.title}>{current.title}</Text>
                  <Text style={styles.subtitle}>{current.subtitle}</Text>

                  {step === 0 && (
                    <View style={styles.formBlock}>
                      <Text style={styles.fieldLabel}>Full Name *</Text>
                      <View style={styles.underlineRow}>
                        <UserRound size={19} color="#8E9EB8" />
                        <TextInput
                          style={styles.underlineInput}
                          value={name}
                          onChangeText={setName}
                          placeholder="Enter your full name"
                          placeholderTextColor="#64748B"
                        />
                      </View>

                      <Text style={styles.fieldLabel}>Mobile Number (OTP Verified)</Text>
                      <View style={[styles.underlineRow, Boolean(user?.phone) && styles.underlineRowLocked]}>
                        <Smartphone size={19} color="#35D0BA" />
                        <TextInput
                          style={[styles.underlineInput, Boolean(user?.phone) && styles.underlineInputLocked]}
                          value={mobile}
                          onChangeText={setMobile}
                          editable={!user?.phone}
                          placeholder="Enter your mobile number"
                          placeholderTextColor="#64748B"
                          keyboardType="phone-pad"
                        />
                        {user?.phone ? <Text style={styles.verifiedTag}>Verified</Text> : null}
                      </View>

                      <Text style={styles.fieldLabel}>
                        Email Address
                        <Text style={styles.asterisk}> *</Text>
                      </Text>
                      <View style={styles.underlineRow}>
                        <Mail size={19} color="#8E9EB8" />
                        <TextInput
                          style={styles.underlineInput}
                          value={email}
                          onChangeText={setEmail}
                          placeholder="Enter your email address"
                          placeholderTextColor="#64748B"
                          keyboardType="email-address"
                          autoCapitalize="none"
                        />
                      </View>

                      <Text style={[styles.fieldLabel, { marginTop: 10 }]}>Gender</Text>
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
                  )}

                  {step === 1 && (
                    <View style={styles.formBlock}>
                      <SearchableDropdown
                        label="Highest Qualification *"
                        placeholder="Select your highest qualification"
                        options={QUALIFICATION_OPTIONS}
                        value={qualification}
                        onChange={setQualification}
                      />

                      <Text style={styles.fieldLabel}>
                        Teaching Experience
                        <Text style={styles.asterisk}> *</Text>
                      </Text>
                      <View style={styles.boardGrid}>
                        {EXPERIENCE_OPTIONS.map((opt) => {
                          const active = experienceYears === opt;
                          return (
                            <Pressable
                              key={opt}
                              style={[styles.boardCard, active && styles.boardCardActive]}
                              onPress={() => setExperienceYears(opt)}
                            >
                              <Text style={[styles.boardText, active && styles.boardTextActive]}>{opt}</Text>
                            </Pressable>
                          );
                        })}
                      </View>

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

                      <Text style={styles.fieldLabel}>
                        Boards
                        <Text style={styles.asterisk}> *</Text>
                      </Text>
                      <View style={styles.boardGrid}>
                        {BOARD_OPTIONS.map((b) => {
                          const active = boards.includes(b);
                          return (
                            <Pressable
                              key={b}
                              style={[styles.boardCard, active && styles.boardCardActive]}
                              onPress={() =>
                                setBoards(prev => (prev.includes(b) ? prev.filter(x => x !== b) : [...prev, b]))}
                            >
                              <Text style={[styles.boardText, active && styles.boardTextActive]}>{b}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {step === 2 && (
                    <View style={styles.formBlock}>
                      <View style={styles.sectionGroup}>
                        <Text style={styles.fieldLabel}>
                          Teaching Mode
                          <Text style={styles.asterisk}> *</Text>
                        </Text>
                        <View style={styles.modeGrid}>
                          {TEACHING_MODE_OPTIONS.map((opt) => {
                            const active = teachingMode === opt.key;
                            return (
                              <Pressable
                                key={opt.key}
                                style={[styles.modeCard, active && styles.modeCardActive]}
                                onPress={() => setTeachingMode(opt.key)}
                              >
                                <Text style={[styles.modeTitle, active && styles.modeTitleActive]}>
                                  {opt.label}
                                </Text>
                                <Text style={[styles.modeHint, active && styles.modeHintActive]}>
                                  {opt.hint}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        {teachingMode === 'online'
                          ? (
                              <Text style={styles.onlineNoteText}>
                                Online Only selected — exact home-visit travel distance is optional on the next step.
                              </Text>
                            )
                          : null}
                      </View>

                      <View style={styles.sectionDivider} />

                      <View style={styles.sectionGroup}>
                        <Text style={styles.fieldLabel}>
                          Weekly Class Schedule (All Classes)
                          <Text style={styles.asterisk}> *</Text>
                        </Text>
                        <Text style={styles.helperText}>
                          Sets the default for all classes. You can customize individual classes below.
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.scheduleGrid}
                        >
                          {TEACHING_SCHEDULE_OPTIONS.map((opt) => {
                            const active = teachingSchedule === opt.key;
                            return (
                              <Pressable
                                key={opt.key}
                                style={[styles.scheduleCard, active && styles.scheduleCardActive]}
                                onPress={() => {
                                  setTeachingSchedule(opt.key);
                                  setClassSchedules({});
                                }}
                              >
                                <Text style={[styles.scheduleTitle, active && styles.scheduleTitleActive]}>
                                  {opt.label}
                                  {' · '}
                                  <Text style={[styles.scheduleSub, active && styles.scheduleTitleActive]}>
                                    {opt.detail}
                                  </Text>
                                </Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      </View>

                      <View style={styles.sectionDivider} />

                      <ClassFeeMatrixCard
                        classes={classes}
                        boards={boards}
                        fees={feeMatrix}
                        onChange={setFeeMatrix}
                        defaultSchedule={teachingSchedule}
                        classSchedules={classSchedules}
                        onClassScheduleChange={(cls, sched) =>
                          setClassSchedules(prev => ({ ...prev, [cls]: sched }))}
                      />

                      <Text style={styles.fieldLabel}>Preferred Timing</Text>
                      <DarkChipGroup options={AVAILABILITY_OPTIONS} selected={availability} onSelect={setAvailability} />

                      <Text style={styles.fieldLabel}>What Makes You Stand Out? (USP, Optional)</Text>
                      <TextInput
                        style={styles.darkTextArea}
                        value={teachingHighlight}
                        onChangeText={setTeachingHighlight}
                        placeholder="e.g. Concept-first teaching, weekly mock tests, 95%+ board results"
                        placeholderTextColor="#64748B"
                      />

                      <Text style={styles.fieldLabel}>Sample Teaching Video URL (Optional)</Text>
                      <TextInput
                        style={styles.darkTextArea}
                        value={sampleVideoUrl}
                        onChangeText={setSampleVideoUrl}
                        placeholder="https://youtube.com/watch?v=..."
                        placeholderTextColor="#64748B"
                        autoCapitalize="none"
                        keyboardType="url"
                      />

                      <Text style={styles.fieldLabel}>Bio / Additional Notes (Optional)</Text>
                      <TextInput
                        style={styles.darkTextArea}
                        value={notes}
                        onChangeText={setNotes}
                        placeholder="Mention achievements or teaching style"
                        placeholderTextColor="#64748B"
                        multiline
                      />
                    </View>
                  )}
                </ScrollView>

                <View style={styles.footer}>
                  <Pressable
                    style={styles.backIconBtn}
                    onPress={() => (step > 0 ? setStep(prev => prev - 1) : signOut())}
                    hitSlop={8}
                  >
                    <ArrowLeft width={20} height={20} color="#CBD5E1" />
                  </Pressable>

                  <Pressable
                    style={[styles.nextBtn, (!canNext || submitting) && styles.nextBtnDisabled]}
                    disabled={!canNext || submitting}
                    onPress={() => void handleNext()}
                  >
                    {submitting
                      ? <ActivityIndicator color="#0A182E" />
                      : (
                          <View style={styles.nextBtnInner}>
                            <Text style={[styles.nextBtnText, (!canNext || submitting) && styles.nextBtnTextDisabled]}>Next Section</Text>
                            <ArrowRight color={(!canNext || submitting) ? '#CBD5E1' : '#0A182E'} width={10} height={15} />
                          </View>
                        )}
                  </Pressable>
                </View>
              </>
            )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#101D36' },
  flex: { flex: 1 },
  topHeader: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 14 },
  stepperRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  stepItem: { alignItems: 'center', width: 68 },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: { backgroundColor: '#35D0BA', borderColor: '#35D0BA' },
  stepNum: { color: '#94A3B8', fontSize: 13, fontWeight: '700' },
  stepNumActive: { color: '#0A182E' },
  stepLabel: { color: '#64748B', fontSize: 10, fontWeight: '600', marginTop: 6, textAlign: 'center' },
  stepLabelActive: { color: '#35D0BA', fontWeight: '700' },
  stepLine: { flex: 1, height: 2, backgroundColor: '#263B63', marginTop: 14, marginHorizontal: -6 },
  stepLineActive: { backgroundColor: '#35D0BA' },
  body: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 28 },
  title: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', marginBottom: 4 },
  subtitle: { color: '#94A3B8', fontSize: 14, lineHeight: 20, marginBottom: 22 },
  formBlock: { gap: 14 },
  fieldLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 4 },
  asterisk: { color: '#35D0BA', fontWeight: '800' },
  underlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    paddingBottom: 10,
    marginBottom: 6,
  },
  underlineInput: { flex: 1, color: '#FFFFFF', fontSize: 15, paddingVertical: 4 },
  underlineRowLocked: { borderBottomColor: 'rgba(53, 208, 186, 0.35)' },
  underlineInputLocked: { color: '#94A3B8' },
  verifiedTag: {
    color: '#35D0BA',
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: 'rgba(53, 208, 186, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  radioRow: { flexDirection: 'row', gap: 22, marginTop: 6 },
  radioItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: { borderColor: '#35D0BA' },
  radioInner: { width: 10, height: 10, borderRadius: 999, backgroundColor: '#35D0BA' },
  radioLabel: { color: '#E2E8F0', fontSize: 14, fontWeight: '600' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  darkChip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#172848',
    borderWidth: 1,
    borderColor: '#2B416D',
  },
  darkChipActive: { backgroundColor: '#35D0BA', borderColor: '#35D0BA' },
  darkChipText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  darkChipTextActive: { color: '#0A182E', fontWeight: '700' },
  customExpWrap: { gap: 6 },
  subLabel: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  darkInputBox: {
    backgroundColor: '#172848',
    borderWidth: 1,
    borderColor: '#2B416D',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontSize: 14,
  },
  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  boardCard: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#2B416D',
    backgroundColor: '#172848',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardCardActive: { borderColor: '#35D0BA', backgroundColor: '#0E4C53' },
  boardText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  boardTextActive: { color: '#35D0BA' },
  sectionGroup: { gap: 8 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeCard: {
    flexGrow: 1,
    minWidth: '30%',
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#2B416D',
    backgroundColor: '#172848',
    gap: 2,
  },
  modeCardActive: { borderColor: '#35D0BA', backgroundColor: '#0E4C53' },
  modeTitle: { fontSize: 12, fontWeight: '700', color: '#E2E8F0' },
  modeTitleActive: { color: '#35D0BA' },
  modeHint: { fontSize: 10, color: '#94A3B8', fontWeight: '500' },
  modeHintActive: { color: '#CCFBF1' },
  onlineNoteText: {
    fontSize: 11.5,
    lineHeight: 16,
    color: '#35D0BA',
    backgroundColor: 'rgba(53, 208, 186, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(53, 208, 186, 0.28)',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  sectionDivider: { height: 1, backgroundColor: '#1E2F4D', marginVertical: 4 },
  helperText: { fontSize: 11, color: '#94A3B8', marginTop: -2, marginBottom: 2 },
  scheduleGrid: { flexDirection: 'row', gap: 8, paddingRight: 12 },
  scheduleCard: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#2B416D',
    backgroundColor: '#172848',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleCardActive: { borderColor: '#35D0BA', backgroundColor: '#0E4C53' },
  scheduleTitle: { fontSize: 12, fontWeight: '600', color: '#CBD5E1' },
  scheduleTitleActive: { color: '#35D0BA' },
  scheduleSub: { fontSize: 11, color: '#94A3B8', fontWeight: '500' },
  darkTextArea: {
    backgroundColor: 'transparent',
    borderBottomWidth: 1.5,
    borderBottomColor: '#2B416D',
    paddingHorizontal: 0,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 22,
    backgroundColor: '#101D36',
  },
  backIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B416D',
    backgroundColor: '#172848',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    height: 46,
    paddingHorizontal: 22,
    backgroundColor: '#35D0BA',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnDisabled: { backgroundColor: '#1E3A4C', borderWidth: 1, borderColor: '#33556D' },
  nextBtnTextDisabled: { color: '#CBD5E1' },
  nextBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nextBtnText: { color: '#0A182E', fontSize: 14, fontWeight: '800' },
});
