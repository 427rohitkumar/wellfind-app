import type { LocationValue } from '@/features/onboarding/components/location-picker-card';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowLeft } from '@/components/ui/icons';
import { ChipRow, SectionCard, toggleInList, VerifiedAccountCard } from '@/components/wf/onboarding-primitives';
import { setActiveAppMode } from '@/features/auth/active-app-mode';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { LocationPickerCard } from '@/features/onboarding/components/location-picker-card';
import {
  BOARD_OPTIONS,
  CLASS_OPTIONS,
  getBudgetOptionsForClassAndBoard,
  SUBJECT_OPTIONS,
  TIMING_OPTIONS,
} from '@/features/onboarding/constants';
import { saveParentRequirement } from '@/features/parent/onboarding/api';
import { getErrorMessage } from '@/lib/api/client';

export function QuickJoinLearnerScreen({
  onComplete,
  onBack,
}: {
  onComplete?: () => void;
  onBack?: () => void;
} = {}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore.use.user();

  const [lookingFor, setLookingFor] = React.useState<'child' | 'self'>('self');
  const [learnerName, setLearnerName] = React.useState(user?.name || '');
  const [studentClass, setStudentClass] = React.useState('Class 8');
  const [board, setBoard] = React.useState('CBSE');
  const [subjects, setSubjects] = React.useState<string[]>([]);
  const [preferredTiming, setPreferredTiming] = React.useState<string>('Evening');
  const budgetOptions = React.useMemo(() => getBudgetOptionsForClassAndBoard(studentClass, board), [studentClass, board]);
  const [budgetRange, setBudgetRange] = React.useState<string>(budgetOptions[0] || '');
  const [location, setLocation] = React.useState<LocationValue>({
    locality: '',
    latitude: '',
    longitude: '',
    locationAddress: '',
    addressLabel: 'Home',
  });
  const [saving, setSaving] = React.useState(false);

  const handleBack = React.useCallback(() => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    setActiveAppMode('teacher');
    router.replace('/');
  }, [onBack, router]);

  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => sub.remove();
  }, [handleBack]);

  const handleSave = async () => {
    if (!studentClass || !board) {
      showMessage({ message: 'Please select class and board.', type: 'warning' });
      return;
    }
    if (subjects.length === 0) {
      showMessage({ message: 'Please pick at least 1 subject.', type: 'warning' });
      return;
    }
    const latNum = Number(location.latitude);
    const lngNum = Number(location.longitude);
    if (!location.locality.trim() || !Number.isFinite(latNum) || !Number.isFinite(lngNum) || !location.latitude.trim()) {
      showMessage({ message: 'Please pin your study location on the map.', type: 'warning' });
      return;
    }

    setSaving(true);
    try {
      await saveParentRequirement({
        name: (learnerName.trim() || user?.name || 'Student').trim(),
        phoneNumber: user?.phone || '',
        lookingFor,
        studentClass,
        board,
        subjects,
        preferredTiming,
        budgetRange: budgetRange || budgetOptions[0] || '',
        locality: location.locality.trim(),
        latitude: latNum,
        longitude: lngNum,
        locationAddress: location.locationAddress.trim(),
      });
      setActiveAppMode('student');
      showMessage({ message: 'Student profile ready! Finding nearby teachers.', type: 'success' });
      if (onComplete)
        onComplete();
      else
        router.replace('/parent');
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          style={styles.backBtn}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft width={18} height={18} color="#FFFFFF" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Join as Parent / Student</Text>
          <Text style={styles.topSub}>Quick setup — your basic info is pre-filled</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <VerifiedAccountCard name={user?.name} phone={user?.phone} email={user?.email} />

        <SectionCard step="1" title="Who Needs Tuition?" sub="Select student class & board">
          <View style={styles.toggleRow}>
            {([
              { key: 'self', label: 'For Myself' },
              { key: 'child', label: 'For My Child' },
            ] as const).map((item) => {
              const active = lookingFor === item.key;
              return (
                <Pressable
                  key={item.key}
                  style={[styles.toggleBtn, active && styles.toggleBtnActive]}
                  onPress={() => setLookingFor(item.key)}
                >
                  <Text style={[styles.toggleText, active && styles.toggleTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {lookingFor === 'child'
            ? (
                <>
                  <Text style={styles.label}>Child Name</Text>
                  <TextInput
                    value={learnerName}
                    onChangeText={setLearnerName}
                    placeholder="Enter student name"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </>
              )
            : null}
          <Text style={styles.label}>Class *</Text>
          <ChipRow options={CLASS_OPTIONS} selected={studentClass} onSelect={setStudentClass} />
          <Text style={styles.label}>Board *</Text>
          <ChipRow options={BOARD_OPTIONS} selected={board} onSelect={setBoard} />
        </SectionCard>

        <SectionCard step="2" title="Subjects, Timing & Budget" sub="Help us match the best home tutors">
          <Text style={styles.label}>Subjects *</Text>
          <ChipRow options={SUBJECT_OPTIONS} selected={subjects} onSelect={s => setSubjects(prev => toggleInList(prev, s))} />
          <Text style={styles.label}>Preferred Timing</Text>
          <ChipRow options={TIMING_OPTIONS.map(t => t.label)} selected={preferredTiming} onSelect={setPreferredTiming} />
          <Text style={styles.label}>Monthly Budget</Text>
          <ChipRow options={budgetOptions} selected={budgetRange} onSelect={setBudgetRange} />
        </SectionCard>

        <SectionCard step="3" title="Study Area (GPS)" sub="Pin your location to discover nearby verified teachers">
          <LocationPickerCard value={location} variant="light" onChange={setLocation} />
        </SectionCard>

        <Pressable
          style={({ pressed }) => [styles.ctaBtn, pressed && { opacity: 0.9 }, saving && { opacity: 0.65 }]}
          onPress={() => void handleSave()}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator size="small" color="#FFFFFF" />
            : <Text style={styles.ctaText}>Save & Find Teachers</Text>}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#101D36' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  topSub: { color: '#94A3B8', fontSize: 12, marginTop: 1 },
  scroll: { flex: 1, backgroundColor: '#F4F7FB', borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  content: { padding: 16, gap: 14 },
  prefillCard: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 14,
    padding: 14,
    gap: 3,
  },
  prefillBadge: { fontSize: 10.5, fontWeight: '700', color: '#0F766E', textTransform: 'uppercase', letterSpacing: 0.4 },
  prefillName: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  prefillMeta: { fontSize: 12.5, color: '#475569' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 99,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 11.5, color: '#64748B' },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  toggleBtnActive: { borderColor: '#0F766E', backgroundColor: '#CCFBF1' },
  toggleText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  toggleTextActive: { color: '#0F766E' },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginTop: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  chipActive: { borderColor: '#0F766E', backgroundColor: '#CCFBF1' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#0F766E', fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  ctaBtn: {
    backgroundColor: '#0F766E',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  ctaText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
