/* eslint-disable perfectionist/sort-imports */
import type { LocationValue } from '@/features/onboarding/components/location-picker-card';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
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
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { ArrowLeft, ArrowRight, Award, Check, Clock, Flask, Mail, Pencil, ShieldCheck, Smartphone, UserRound, Users, Wallet } from '@/components/ui/icons';
import { useAuthStore } from '@/features/auth/use-auth-store';
import {
  BOARD_OPTIONS,
  getBudgetOptionsForClassAndBoard,
  SUBJECT_OPTIONS,
  TIMING_OPTIONS,
} from '@/features/onboarding/constants';
import { LocationStepView } from '@/features/teacher/onboarding/components/location-step-view';
import { getErrorMessage } from '@/lib/api/client';
import { fetchParentRequirement, saveParentRequirement } from './api';

const PARENT_HERO_IMG = require('../../../../assets/Mother-and-Son School-Portrait.png');
const STUDENT_HERO_IMG = require('../../../../assets/class-9-10.png');

function getSections(lookingFor: 'child' | 'self') {
  if (lookingFor === 'self') {
    return [
      { key: 'class', short: 'Class & Board', title: 'Your Class & Board', subtitle: 'Select your current class and school board.' },
      { key: 'subjects', short: 'Subjects', title: 'Subjects & Timing', subtitle: 'Choose subjects you need help with and preferred slot.' },
      { key: 'budget', short: 'Preferences', title: 'Budget & Preferences', subtitle: 'Set your monthly budget and tutor preference.' },
      { key: 'location', short: 'Location', title: 'Study Location', subtitle: 'Pin your location to find verified teachers nearby.' },
    ] as const;
  }
  return [
    { key: 'class', short: 'Class & Board', title: 'Child\'s Class & Board', subtitle: 'Select your child\'s class and school board.' },
    { key: 'subjects', short: 'Subjects', title: 'Subjects & Timing', subtitle: 'Choose subjects your child needs help with and preferred slot.' },
    { key: 'budget', short: 'Preferences', title: 'Budget & Preferences', subtitle: 'Set your monthly budget, name, and tutor preference.' },
    { key: 'location', short: 'Location', title: 'Home Location', subtitle: 'Pin your home location to find verified teachers nearby.' },
  ] as const;
}

function FieldLabel({ text, required }: { text: string; required?: boolean }) {
  return (
    <Text style={styles.label}>
      {text}
      {required ? <Text style={styles.reqStar}> *</Text> : null}
    </Text>
  );
}

const CLASS_GROUPS = [
  { key: 'pre', label: 'Pre-Primary', desc: 'For early learning', items: ['Nursery', 'LKG', 'UKG'] },
  { key: 'primary', label: 'Class 1 – 5', desc: 'Primary classes', items: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
  { key: 'secondary', label: 'Class 6 – 10', desc: 'Middle & high school', items: ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'] },
] as const;

function GroupBadgeIcon({ groupKey }: { groupKey: 'pre' | 'primary' | 'secondary' }) {
  if (groupKey === 'pre') {
    return (
      <View style={[styles.groupIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.14)' }]}>
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Rect x="4" y="16" width="16" height="4" rx="2" fill="#F59E0B" />
          <Rect x="6" y="11" width="12" height="4" rx="2" fill="#EF4444" />
          <Rect x="8" y="6" width="8" height="4" rx="2" fill="#35D0BA" />
          <Circle cx="12" cy="4" r="2" fill="#38BDF8" />
        </Svg>
      </View>
    );
  }
  if (groupKey === 'primary') {
    return (
      <View style={[styles.groupIconBox, { backgroundColor: 'rgba(56, 189, 248, 0.14)' }]}>
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Rect x="4" y="5" width="16" height="5" rx="1.5" fill="#38BDF8" />
          <Rect x="5" y="11" width="15" height="5" rx="1.5" fill="#FACC15" />
          <Rect x="4" y="17" width="16" height="4" rx="1.5" fill="#35D0BA" />
        </Svg>
      </View>
    );
  }
  return (
    <View style={[styles.groupIconBox, { backgroundColor: 'rgba(53, 208, 186, 0.14)' }]}>
      <Flask size={21} color="#35D0BA" />
    </View>
  );
}

function BoardCardIcon({ board, active }: { board: string; active: boolean }) {
  const color = active ? '#35D0BA' : '#94A3B8';
  if (board === 'CBSE') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <Path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </Svg>
    );
  }
  if (board === 'Bihar Board') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 22v-7" />
        <Path d="M17 15a5 5 0 0 0-10 0Z" />
        <Path d="M15 9a3 3 0 0 0-6 0Z" />
      </Svg>
    );
  }
  if (board === 'ICSE')
    return <ShieldCheck size={20} color={color} />;
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="3" y="3" width="7" height="7" rx="1.5" />
      <Rect x="14" y="3" width="7" height="7" rx="1.5" />
      <Rect x="3" y="14" width="7" height="7" rx="1.5" />
      <Rect x="14" y="14" width="7" height="7" rx="1.5" />
    </Svg>
  );
}

function StepClassBoard({
  lookingFor,
  studentClass,
  board,
  onClassChange,
  onBoardChange,
}: {
  lookingFor: 'child' | 'self';
  studentClass: string;
  board: string;
  onClassChange: (val: string) => void;
  onBoardChange: (val: string) => void;
}) {
  const visibleGroups = lookingFor === 'self'
    ? CLASS_GROUPS.filter(g => g.key !== 'pre')
    : CLASS_GROUPS;

  return (
    <View style={styles.stepContent}>
      <View style={styles.sectionTitleRow}>
        <Award size={16} color="#35D0BA" />
        <FieldLabel text={lookingFor === 'child' ? 'Select Child\'s Class' : 'Select Your Class'} required />
      </View>

      {visibleGroups.map(group => (
        <View key={group.key} style={styles.classGroupCard}>
          <View style={styles.classGroupHeader}>
            <GroupBadgeIcon groupKey={group.key} />
            <View style={styles.classGroupTitleCol}>
              <Text style={styles.groupCardTitle}>{group.label}</Text>
              <Text style={styles.groupCardSub}>{group.desc}</Text>
            </View>
          </View>
          <View style={styles.classGroupChips}>
            {group.items.map((cls) => {
              const active = studentClass === cls;
              return (
                <Pressable
                  key={cls}
                  style={[styles.groupClassChip, active && styles.groupClassChipActive]}
                  onPress={() => onClassChange(cls)}
                >
                  <Text style={[styles.groupClassText, active && styles.groupClassTextActive]}>{cls}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      <View style={[styles.sectionTitleRow, { marginTop: 6 }]}>
        <Award size={16} color="#35D0BA" />
        <FieldLabel text="School Board" required />
      </View>

      <View style={styles.boardGrid}>
        {BOARD_OPTIONS.map((b) => {
          const active = board === b;
          return (
            <Pressable
              key={b}
              style={[styles.boardCard, active && styles.boardCardActive]}
              onPress={() => onBoardChange(b)}
            >
              {active
                ? (
                    <View style={styles.boardCheck}>
                      <Check size={10} color="#0A182E" />
                    </View>
                  )
                : null}
              <BoardCardIcon board={b} active={active} />
              <Text style={[styles.boardLabel, active && styles.boardLabelActive]}>
                {b}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SubjectMiniIcon({ subject, active }: { subject: string; active: boolean }) {
  const color = active ? '#0A182E' : '#35D0BA';
  if (subject.includes('Math')) {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Rect x="4" y="2" width="16" height="20" rx="2" />
        <Line x1="8" y1="6" x2="16" y2="6" />
        <Line x1="8" y1="12" x2="10" y2="12" />
        <Line x1="14" y1="12" x2="16" y2="12" />
        <Line x1="8" y1="16" x2="10" y2="16" />
        <Line x1="14" y1="16" x2="16" y2="16" />
      </Svg>
    );
  }
  if (subject.includes('Science') && !subject.includes('Social'))
    return <Flask size={16} color={color} />;
  if (subject.includes('Social')) {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx="12" cy="12" r="9" />
        <Path d="M3.6 9h16.8M3.6 15h16.8" />
        <Path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </Svg>
    );
  }
  if (subject.includes('Computer')) {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Rect x="3" y="4" width="18" height="12" rx="2" />
        <Line x1="2" y1="20" x2="22" y2="20" />
      </Svg>
    );
  }
  if (subject === 'All Subjects') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Rect x="3" y="3" width="7" height="7" rx="1.5" />
        <Rect x="14" y="3" width="7" height="7" rx="1.5" />
        <Rect x="3" y="14" width="7" height="7" rx="1.5" />
        <Rect x="14" y="14" width="7" height="7" rx="1.5" />
      </Svg>
    );
  }
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <Path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </Svg>
  );
}

function TimingIcon({ label, active }: { label: string; active: boolean }) {
  const color = active ? '#35D0BA' : '#94A3B8';
  if (label.includes('Morning') || label.includes('Afternoon')) {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx="12" cy="12" r="4" />
        <Path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </Svg>
    );
  }
  if (label.includes('Evening') || label.includes('Late')) {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </Svg>
    );
  }
  return <Clock size={16} color={color} />;
}

function StepSubjectsTiming({
  subjects,
  preferredTiming,
  onSubjectsChange,
  onTimingChange,
}: {
  subjects: string[];
  preferredTiming: string;
  onSubjectsChange: (val: string[]) => void;
  onTimingChange: (val: string) => void;
}) {
  const allSelected = subjects.includes('All Subjects');
  const individualSubjects = React.useMemo(
    () => SUBJECT_OPTIONS.filter(s => !s.toLowerCase().includes('all ')),
    [],
  );

  const toggleItem = (subj: string) => {
    if (subj === 'All Subjects') {
      onSubjectsChange(allSelected ? [] : ['All Subjects']);
      return;
    }
    const clean = subjects.filter(s => s !== 'All Subjects');
    onSubjectsChange(clean.includes(subj) ? clean.filter(s => s !== subj) : [...clean, subj]);
  };

  return (
    <View style={styles.stepContent}>
      <FieldLabel text="Select Subjects" required />
      <View style={styles.subjGrid}>
        {(['All Subjects', ...individualSubjects] as const).map((subj) => {
          const active = subjects.includes(subj);
          return (
            <Pressable
              key={subj}
              style={[styles.subjMiniCard, active && styles.subjMiniCardActive]}
              onPress={() => toggleItem(subj)}
            >
              <View style={[styles.subjIconBadge, active && styles.subjIconBadgeActive]}>
                <SubjectMiniIcon subject={subj} active={active} />
              </View>
              <Text style={[styles.subjMiniText, active && styles.subjMiniTextActive]} numberOfLines={2}>
                {subj}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FieldLabel text="Preferred Timing" required />
      <View style={styles.gridWrap}>
        {TIMING_OPTIONS.map((t) => {
          const active = preferredTiming === t.label;
          return (
            <Pressable
              key={t.label}
              style={[
                styles.timingCard,
                t.label === 'Flexible' && styles.timingCardFull,
                active && styles.timingCardActive,
              ]}
              onPress={() => onTimingChange(t.label)}
            >
              <View style={styles.timingTopRow}>
                <TimingIcon label={t.label} active={active} />
                <Text style={[styles.timingLabel, active && styles.timingLabelActive]}>{t.label}</Text>
              </View>
              <Text style={styles.timingDetail}>{t.detail}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function parseBudgetDisplay(opt: string): { main: string; sub: string } {
  const idx = opt.indexOf('(');
  if (idx !== -1) {
    return {
      main: opt.slice(0, idx).replace('/ month', '').replace(/\s*–\s*/g, '–').trim(),
      sub: opt.slice(idx).replace(/[()]/g, '').trim(),
    };
  }
  return {
    main: opt.replace('/ month', '').replace(/\s*–\s*/g, '–').trim(),
    sub: 'per month',
  };
}

type GenderVisualKind = 'boy' | 'girl' | 'other' | 'any' | 'female-teacher' | 'male-teacher';

function GenderVisualIcon({ kind, color }: { kind: GenderVisualKind; color: string }) {
  if (kind === 'any') {
    return (
      <Svg width={28} height={24} viewBox="0 0 28 24" fill="none">
        <Circle cx={14} cy={7} r={3.2} stroke={color} strokeWidth={1.6} />
        <Path d="M8.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
        <Circle cx={6} cy={9.5} r={2.4} stroke={color} strokeWidth={1.5} />
        <Path d="M2 20c0-2.2 1.8-3.8 4-3.8 1 0 1.9.3 2.6.8" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
        <Circle cx={22} cy={9.5} r={2.4} stroke={color} strokeWidth={1.5} />
        <Path d="M26 20c0-2.2-1.8-3.8-4-3.8-1 0-1.9.3-2.6.8" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === 'girl' || kind === 'female-teacher') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Path d="M7.5 11.5C7 8 9 5.5 12 5.5s5 2.5 4.5 6" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
        <Circle cx={12} cy={9.5} r={3.2} stroke={color} strokeWidth={1.6} />
        <Path d="M6.5 20c.5-3.4 2.7-5 5.5-5s5 1.6 5.5 5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M10 15.2l2 1.8 2-1.8" stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  if (kind === 'male-teacher') {
    return (
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={8.5} r={3.4} stroke={color} strokeWidth={1.6} />
        <Path d="M9 7.2c1.2-.9 4.8-.9 6 0" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M6.5 20c.5-3.4 2.7-5 5.5-5s5 1.6 5.5 5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M12 15v4" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={9} r={3.4} stroke={color} strokeWidth={1.6} />
      {kind === 'boy' && <Path d="M8.8 7.6c1.4-1.3 5-1.3 6.4 0" stroke={color} strokeWidth={1.5} strokeLinecap="round" />}
      {kind === 'other' && <Path d="M9.8 6.5l2.2 1.6 2.2-1.6" stroke={color} strokeWidth={1.4} strokeLinecap="round" />}
      <Path d="M6.5 20c.5-3.4 2.7-5 5.5-5s5 1.6 5.5 5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

function GenderSectionCard<T extends string>({
  title,
  headerIcon,
  options,
  value,
  onChange,
}: {
  title: string;
  headerIcon: React.ReactNode;
  options: ReadonlyArray<{ key: T; label: string; visual: GenderVisualKind }>;
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <View style={styles.genderSectionCard}>
      <View style={styles.genderSectionHead}>
        <View style={styles.genderSectionIcon}>{headerIcon}</View>
        <Text style={[styles.genderSectionTitle, { flex: 1 }]}>{title}</Text>
      </View>
      <View style={styles.threeCol}>
        {options.map((opt) => {
          const active = value === opt.key;
          const color = active ? '#0A182E' : '#CBD5E1';
          return (
            <Pressable
              key={opt.key}
              style={[styles.genderVisualCard, active && styles.genderVisualCardActive]}
              onPress={() => onChange(opt.key)}
            >
              <GenderVisualIcon kind={opt.visual} color={color} />
              <Text
                style={[styles.genderVisualLabel, active && styles.genderVisualLabelActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function StudentCapHeaderIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M4 8.5L12 5l8 3.5-8 3.5-8-3.5z" stroke="#35D0BA" strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M8.5 11.2V13c0 1.9 1.6 3.2 3.5 3.2s3.5-1.3 3.5-3.2v-1.8" stroke="#35D0BA" strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M6.5 21c.6-2.8 2.8-4.2 5.5-4.2s4.9 1.4 5.5 4.2" stroke="#35D0BA" strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M20 8.8v3.7" stroke="#35D0BA" strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

const STUDENT_GENDER_OPTIONS = [
  { key: 'male', label: 'Male (Boy)', visual: 'boy' },
  { key: 'female', label: 'Female (Girl)', visual: 'girl' },
  { key: 'other', label: 'Other', visual: 'other' },
] as const;

const TUTOR_GENDER_OPTIONS = [
  { key: 'any', label: 'Any Gender', visual: 'any' },
  { key: 'female', label: 'Female Teacher', visual: 'female-teacher' },
  { key: 'male', label: 'Male Teacher', visual: 'male-teacher' },
] as const;

function BudgetOptionsGrid({
  budgetOptions,
  budgetRange,
  onBudgetChange,
}: {
  budgetOptions: readonly string[];
  budgetRange: string;
  onBudgetChange: (val: string) => void;
}) {
  return (
    <View style={styles.subjGrid}>
      {budgetOptions.map((opt) => {
        const active = budgetRange === opt;
        const { main, sub } = parseBudgetDisplay(opt);
        return (
          <Pressable
            key={opt}
            style={[styles.budgetMiniCard, active && styles.subjMiniCardActive]}
            onPress={() => onBudgetChange(opt)}
          >
            <View style={[styles.budgetIconBadge, active && styles.subjIconBadgeActive]}>
              <Wallet size={14} color={active ? '#0A182E' : '#35D0BA'} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.budgetMainText, active && styles.subjMiniTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                {main}
              </Text>
              <Text style={styles.budgetSubText} numberOfLines={1}>{sub}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function UnderlineField({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  editable = true,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  editable?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences';
}) {
  return (
    <>
      <FieldLabel text={label} required />
      <View style={styles.underlineRow}>
        {icon}
        <TextInput
          style={styles.underlineInput}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          placeholder={placeholder}
          placeholderTextColor="#64748B"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
        />
      </View>
    </>
  );
}

function StepBudgetDetails({
  lookingFor,
  budgetOptions,
  budgetRange,
  name,
  email,
  phoneNumber,
  phoneLocked,
  studentGender,
  preferredTeacherGender,
  notes,
  onBudgetChange,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  onStudentGenderChange,
  onPreferredGenderChange,
  onNotesChange,
}: {
  lookingFor: 'child' | 'self';
  budgetOptions: readonly string[];
  budgetRange: string;
  name: string;
  email: string;
  phoneNumber: string;
  phoneLocked: boolean;
  studentGender: 'male' | 'female' | 'other';
  preferredTeacherGender: 'any' | 'female' | 'male';
  notes: string;
  onBudgetChange: (val: string) => void;
  onNameChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onStudentGenderChange: (val: 'male' | 'female' | 'other') => void;
  onPreferredGenderChange: (val: 'any' | 'female' | 'male') => void;
  onNotesChange: (val: string) => void;
}) {
  return (
    <View style={styles.stepContent}>
      <UnderlineField
        label={lookingFor === 'child' ? 'Parent Name' : 'Student Name'}
        icon={<UserRound size={17} color="#35D0BA" />}
        value={name}
        onChangeText={onNameChange}
        placeholder="Enter full name"
      />
      <UnderlineField
        label="Mobile Number"
        icon={<Smartphone size={17} color="#35D0BA" />}
        value={phoneNumber}
        onChangeText={onPhoneChange}
        editable={!phoneLocked}
        placeholder="10-digit mobile number"
        keyboardType="phone-pad"
      />
      <UnderlineField
        label="Email Address"
        icon={<Mail size={17} color="#35D0BA" />}
        value={email}
        onChangeText={onEmailChange}
        placeholder="Enter your email address"
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <FieldLabel text="Monthly Budget" required />
      <BudgetOptionsGrid
        budgetOptions={budgetOptions}
        budgetRange={budgetRange}
        onBudgetChange={onBudgetChange}
      />

      <GenderSectionCard
        title={lookingFor === 'child' ? 'Student\'s Gender (Who will be studying?)' : 'Your Gender (Who will be studying?)'}
        headerIcon={<StudentCapHeaderIcon />}
        options={STUDENT_GENDER_OPTIONS}
        value={studentGender}
        onChange={onStudentGenderChange}
      />

      <GenderSectionCard
        title="Preferred Tutor Gender (Who should teach?)"
        headerIcon={<Users size={18} color="#35D0BA" />}
        options={TUTOR_GENDER_OPTIONS}
        value={preferredTeacherGender}
        onChange={onPreferredGenderChange}
      />

      <FieldLabel text="Additional Notes (Optional)" />
      <View style={styles.underlineRow}>
        <Pencil size={16} color="#64748B" />
        <TextInput
          style={[styles.underlineInput, styles.notesInput]}
          value={notes}
          onChangeText={onNotesChange}
          placeholder="Any specific exam, weak subject, or landmark"
          placeholderTextColor="#64748B"
          multiline
        />
      </View>
    </View>
  );
}

function StepHeader({
  sections,
  step,
  lookingFor,
  title,
  subtitle,
}: {
  sections: ReturnType<typeof getSections>;
  step: number;
  lookingFor: 'child' | 'self';
  title: string;
  subtitle: string;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.stepperRow}>
        {sections.map((s, idx) => {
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
                <Text style={[styles.stepShort, active && styles.stepShortActive]} numberOfLines={1}>
                  {s.short}
                </Text>
              </View>
              {idx < sections.length - 1 && (
                <View style={[styles.stepLine, done && styles.stepLineActive]} />
              )}
            </React.Fragment>
          );
        })}
      </View>

      <View style={styles.heroRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.roleBadgePill}>
            <Users size={13} color="#35D0BA" />
            <Text style={styles.roleBadgeText}>
              {lookingFor === 'child' ? 'Parent Sign Up' : 'Student Sign Up'}
            </Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {step === 0
          ? (
              <View style={styles.heroThumbWrap}>
                <Image
                  source={lookingFor === 'self' ? STUDENT_HERO_IMG : PARENT_HERO_IMG}
                  style={styles.heroThumb}
                  contentFit="cover"
                />
              </View>
            )
          : null}
      </View>
    </View>
  );
}

function StepFooter({
  step,
  canNext,
  submitting,
  onBack,
  onNext,
}: {
  step: number;
  canNext: boolean;
  submitting: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <View style={styles.footer}>
      {step > 0
        ? (
            <Pressable style={styles.backIconBtn} onPress={onBack}>
              <ArrowLeft width={20} height={20} color="#CBD5E1" />
            </Pressable>
          )
        : <View />}
      <Pressable
        style={[styles.nextBtn, (!canNext || submitting) && styles.nextBtnDisabled]}
        disabled={!canNext || submitting}
        onPress={onNext}
      >
        {submitting
          ? <ActivityIndicator color="#0A182E" />
          : (
              <View style={styles.nextInner}>
                <Text style={[styles.nextText, (!canNext || submitting) && styles.nextBtnTextDisabled]}>Next Section</Text>
                <ArrowRight color={(!canNext || submitting) ? '#CBD5E1' : '#0A182E'} width={10} height={15} />
              </View>
            )}
      </Pressable>
    </View>
  );
}

function canProceedParentStep(
  step: number,
  state: {
    studentClass: string;
    board: string;
    subjects: string[];
    preferredTiming: string;
    budgetRange: string;
    name: string;
    email: string;
    phoneNumber: string;
    location: LocationValue;
  },
) {
  if (step === 0)
    return Boolean(state.studentClass) && Boolean(state.board);
  if (step === 1)
    return state.subjects.length > 0 && Boolean(state.preferredTiming);
  if (step === 2) {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim());
    const phoneOk = state.phoneNumber.replace(/\D/g, '').length >= 10;
    return Boolean(state.budgetRange) && state.name.trim().length >= 2 && emailOk && phoneOk;
  }
  const latOk = state.location.latitude.trim() !== '' && Number.isFinite(Number(state.location.latitude));
  const lngOk = state.location.longitude.trim() !== '' && Number.isFinite(Number(state.location.longitude));
  return Boolean(state.location.locality.trim()) && latOk && lngOk;
}

function useParentOnboardingForm(onComplete?: () => void) {
  const router = useRouter();
  const user = useAuthStore.use.user();
  const [step, setStep] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);

  const [lookingFor, setLookingFor] = React.useState<'child' | 'self'>(user?.lookingFor || 'child');
  const [studentClass, setStudentClass] = React.useState('');
  const [board, setBoard] = React.useState('CBSE');
  const [subjects, setSubjects] = React.useState<string[]>([]);
  const [preferredTiming, setPreferredTiming] = React.useState('Evening');
  const budgetOptions = React.useMemo(() => getBudgetOptionsForClassAndBoard(studentClass, board), [studentClass, board]);
  const [selectedBudgetRange, setBudgetRange] = React.useState<string>('');
  const budgetRange = budgetOptions.includes(selectedBudgetRange) ? selectedBudgetRange : budgetOptions[0];
  const [name, setName] = React.useState(user?.name || '');
  const [email, setEmail] = React.useState(user?.email?.includes('@phone.') ? '' : (user?.email || ''));
  const [phoneNumber, setPhoneNumber] = React.useState(user?.phone || '');
  const [studentGender, setStudentGender] = React.useState<'male' | 'female' | 'other'>('male');
  const [preferredTeacherGender, setPreferredTeacherGender] = React.useState<'any' | 'female' | 'male'>('any');
  const [notes, setNotes] = React.useState('');
  const [radiusKm, setRadiusKm] = React.useState('2');
  const [location, setLocation] = React.useState<LocationValue>({
    locality: '',
    latitude: '',
    longitude: '',
    locationAddress: '',
  });

  React.useEffect(() => {
    let active = true;
    fetchParentRequirement().then((req) => {
      if (!active || !req)
        return;
      if (req.lookingFor)
        setLookingFor(req.lookingFor);
      if (req.studentClass)
        setStudentClass(req.studentClass);
      if (req.board)
        setBoard(req.board);
      if (Array.isArray(req.subjects)) {
        const list = req.subjects.map(s => (typeof s === 'string' ? s : s?.subject || '')).filter(Boolean);
        if (list.length > 0)
          setSubjects(list);
      }
      if (req.preferredTiming)
        setPreferredTiming(req.preferredTiming);
      if (req.budgetRange)
        setBudgetRange(req.budgetRange);
      if (req.name)
        setName(req.name);
      if (req.studentGender)
        setStudentGender(req.studentGender);
      if (req.preferredTeacherGender)
        setPreferredTeacherGender(req.preferredTeacherGender);
      if (req.additionalNotes)
        setNotes(req.additionalNotes);
      if (req.locality || req.latitude || req.longitude) {
        setLocation({
          locality: req.locality || '',
          latitude: req.latitude != null ? String(req.latitude) : '',
          longitude: req.longitude != null ? String(req.longitude) : '',
          locationAddress: req.locationAddress || '',
        });
      }
    }).catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const canNext = canProceedParentStep(step, { studentClass, board, subjects, preferredTiming, budgetRange, name, email, phoneNumber, location });

  const handleSave = async () => {
    setSubmitting(true);
    try {
      const latNum = Number(location.latitude);
      const lngNum = Number(location.longitude);
      await saveParentRequirement({
        lookingFor,
        studentClass,
        board,
        subjects,
        preferredTiming,
        locality: location.locality.trim(),
        latitude: Number.isFinite(latNum) && location.latitude.trim() ? latNum : null,
        longitude: Number.isFinite(lngNum) && location.longitude.trim() ? lngNum : null,
        locationAddress: location.locationAddress.trim(),
        budgetRange,
        name: name.trim(),
        phoneNumber: phoneNumber.trim() || user?.phone || undefined,
        studentGender,
        preferredTeacherGender,
        additionalNotes: notes.trim(),
      });
      showMessage({ message: 'Requirement saved! Opening Teacher Map.', type: 'success' });
      if (onComplete)
        onComplete();
      else
        router.replace('/parent');
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setSubmitting(false);
    }
  };

  return { step, setStep, submitting, canNext, handleSave, lookingFor, setLookingFor, studentClass, setStudentClass, board, setBoard, subjects, setSubjects, preferredTiming, setPreferredTiming, budgetOptions, budgetRange, setBudgetRange, name, setName, email, setEmail, phoneNumber, setPhoneNumber, phoneLocked: Boolean(user?.phone), studentGender, setStudentGender, preferredTeacherGender, setPreferredTeacherGender, notes, setNotes, radiusKm, setRadiusKm, location, setLocation };
}

export function ParentOnboardingScreen({ onComplete }: { onComplete?: () => void } = {}) {
  const f = useParentOnboardingForm(onComplete);
  const sections = getSections(f.lookingFor);
  const current = sections[f.step];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" backgroundColor="#0B132B" />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <StepHeader
          sections={sections}
          step={f.step}
          lookingFor={f.lookingFor}
          title={current.title}
          subtitle={current.subtitle}
        />

        {f.step === 3
          ? (
              <LocationStepView
                location={f.location}
                radiusKm={f.radiusKm}
                radiusTitle="Search Radius"
                completeLabel="Find Teachers"
                pinRole={f.lookingFor === 'self' ? 'student' : 'parent'}
                submitting={f.submitting}
                onLocationChange={f.setLocation}
                onRadiusChange={f.setRadiusKm}
                onBack={() => f.setStep(2)}
                onComplete={() => void f.handleSave()}
              />
            )
          : (
              <>
                <ScrollView
                  style={styles.flex}
                  contentContainerStyle={styles.scrollBody}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {f.step === 0 && (
                    <StepClassBoard
                      lookingFor={f.lookingFor}
                      studentClass={f.studentClass}
                      board={f.board}
                      onClassChange={f.setStudentClass}
                      onBoardChange={f.setBoard}
                    />
                  )}
                  {f.step === 1 && (
                    <StepSubjectsTiming
                      subjects={f.subjects}
                      preferredTiming={f.preferredTiming}
                      onSubjectsChange={f.setSubjects}
                      onTimingChange={f.setPreferredTiming}
                    />
                  )}
                  {f.step === 2 && (
                    <StepBudgetDetails
                      lookingFor={f.lookingFor}
                      budgetOptions={f.budgetOptions}
                      budgetRange={f.budgetRange}
                      name={f.name}
                      email={f.email}
                      phoneNumber={f.phoneNumber}
                      phoneLocked={f.phoneLocked}
                      studentGender={f.studentGender}
                      preferredTeacherGender={f.preferredTeacherGender}
                      notes={f.notes}
                      onBudgetChange={f.setBudgetRange}
                      onNameChange={f.setName}
                      onEmailChange={f.setEmail}
                      onPhoneChange={f.setPhoneNumber}
                      onStudentGenderChange={f.setStudentGender}
                      onPreferredGenderChange={f.setPreferredTeacherGender}
                      onNotesChange={f.setNotes}
                    />
                  )}
                </ScrollView>

                <StepFooter
                  step={f.step}
                  canNext={f.canNext}
                  submitting={f.submitting}
                  onBack={() => f.setStep(s => Math.max(0, s - 1))}
                  onNext={() => f.setStep(s => s + 1)}
                />
              </>
            )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0B132B' },
  flex: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 26, paddingBottom: 18 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 28 },
  stepItem: { alignItems: 'center', gap: 5 },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#334155',
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: { borderColor: '#35D0BA', backgroundColor: '#35D0BA' },
  stepNum: { fontSize: 11.5, fontWeight: '800', color: '#64748B' },
  stepNumActive: { color: '#0A182E' },
  stepLine: { flex: 1, height: 2, backgroundColor: '#1E293B', marginHorizontal: 4, marginBottom: 16 },
  stepLineActive: { backgroundColor: '#35D0BA' },
  stepShort: { fontSize: 10, fontWeight: '700', color: '#64748B', textAlign: 'center' },
  stepShortActive: { color: '#35D0BA' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  roleBadgePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(53, 208, 186, 0.45)',
    backgroundColor: 'rgba(53, 208, 186, 0.1)',
    marginBottom: 8,
  },
  roleBadgeText: { fontSize: 11.5, fontWeight: '700', color: '#35D0BA' },
  heroThumbWrap: {
    width: 78,
    height: 78,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(53, 208, 186, 0.35)',
    backgroundColor: '#101D36',
  },
  heroThumb: { width: '100%', height: '100%' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 },
  classGroupCard: {
    gap: 10,
    backgroundColor: '#101D36',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 15,
    padding: 12,
  },
  classGroupHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  classGroupTitleCol: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  groupIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCardTitle: { fontSize: 13.5, fontWeight: '800', color: '#F8FAFC' },
  groupCardSub: { fontSize: 11, color: '#94A3B8' },
  classGroupChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  groupClassChip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#273549',
    backgroundColor: '#0B132B',
  },
  groupClassChipActive: { borderColor: '#35D0BA', backgroundColor: '#35D0BA' },
  groupClassText: { fontSize: 12, fontWeight: '700', color: '#CBD5E1' },
  groupClassTextActive: { color: '#0A182E', fontWeight: '800' },
  boardGrid: { flexDirection: 'row', gap: 8 },
  boardCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#101D36',
    position: 'relative',
  },
  boardCardActive: { borderColor: '#35D0BA', backgroundColor: 'rgba(53, 208, 186, 0.12)' },
  boardCheck: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardLabel: { fontSize: 11, fontWeight: '700', color: '#CBD5E1', textAlign: 'center' },
  boardLabelActive: { color: '#FFFFFF', fontWeight: '800' },
  allSubjChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#35D0BA',
    backgroundColor: 'rgba(53, 208, 186, 0.12)',
  },
  title: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  subtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4 },
  scrollBody: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24 },
  stepContent: { gap: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#CBD5E1', marginTop: 6 },
  reqStar: { color: '#F87171', fontWeight: '800' },
  twoCol: { flexDirection: 'row', gap: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  darkChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#101D36',
  },
  darkChipActive: { borderColor: '#35D0BA', backgroundColor: '#35D0BA' },
  darkChipText: { fontSize: 12.5, fontWeight: '700', color: '#CBD5E1' },
  darkChipTextActive: { color: '#0A182E', fontWeight: '800' },
  subjGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  subjMiniCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#101D36',
  },
  subjMiniCardActive: { borderColor: '#35D0BA', backgroundColor: 'rgba(53, 208, 186, 0.14)' },
  subjIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#0B132B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjIconBadgeActive: { backgroundColor: '#35D0BA' },
  subjMiniText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#CBD5E1' },
  subjMiniTextActive: { color: '#FFFFFF', fontWeight: '800' },
  budgetMiniCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#101D36',
  },
  budgetIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: '#0B132B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetMainText: { fontSize: 11.5, fontWeight: '800', color: '#CBD5E1' },
  budgetSubText: { fontSize: 10, color: '#94A3B8', marginTop: 1 },
  genderSectionCard: {
    marginTop: 14,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#101D36',
    gap: 12,
  },
  genderSectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  genderSectionIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(53, 208, 186, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderSectionTitle: { fontSize: 13.5, fontWeight: '800', color: '#F1F5F9' },
  threeCol: { flexDirection: 'row', gap: 8 },
  genderVisualCard: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#2B416D',
    backgroundColor: '#16243D',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  genderVisualCardActive: {
    borderColor: '#35D0BA',
    backgroundColor: '#35D0BA',
  },
  genderVisualLabel: { fontSize: 11.5, fontWeight: '700', color: '#E2E8F0', textAlign: 'center' },
  genderVisualLabelActive: { color: '#0A182E', fontWeight: '800' },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  timingCard: {
    width: '48%',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#101D36',
  },
  timingCardFull: { width: '100%' },
  timingCardActive: { borderColor: '#35D0BA', backgroundColor: 'rgba(53, 208, 186, 0.12)' },
  timingTopRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  timingLabel: { fontSize: 13.5, fontWeight: '800', color: '#E2E8F0' },
  timingLabelActive: { color: '#35D0BA' },
  timingDetail: { fontSize: 11.5, color: '#94A3B8', marginTop: 2 },
  underlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: '#334155',
    paddingVertical: 6,
  },
  underlineInput: { flex: 1, fontSize: 15, color: '#FFFFFF', paddingVertical: 6 },
  notesInput: { minHeight: 54, textAlignVertical: 'top' },
  pillBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#1E293B',
    backgroundColor: '#101D36',
    alignItems: 'center',
  },
  pillBtnActive: { borderColor: '#35D0BA', backgroundColor: '#35D0BA' },
  pillText: { fontSize: 13, fontWeight: '700', color: '#CBD5E1' },
  pillTextActive: { color: '#0A182E', fontWeight: '800' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    backgroundColor: '#0B132B',
  },
  backIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnDisabled: { backgroundColor: '#1E3A4C', borderWidth: 1, borderColor: '#33556D' },
  nextBtnTextDisabled: { color: '#CBD5E1' },
  nextInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nextText: { color: '#0A182E', fontSize: 14, fontWeight: '800' },
});
