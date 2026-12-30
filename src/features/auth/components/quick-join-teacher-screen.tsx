import type { LocationValue } from '@/features/onboarding/components/location-picker-card';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowLeft } from '@/components/ui/icons';
import { ChipRow, SectionCard, toggleInList, VerifiedAccountCard } from '@/components/wf/onboarding-primitives';
import { setActiveAppMode } from '@/features/auth/active-app-mode';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { LocationPickerCard } from '@/features/onboarding/components/location-picker-card';
import {
  AVAILABILITY_OPTIONS,
  BOARD_OPTIONS,
  CLASS_OPTIONS,
  EXPERIENCE_OPTIONS,
  QUALIFICATION_OPTIONS,
  SUBJECT_OPTIONS,
} from '@/features/onboarding/constants';
import { saveTeacherOnboarding } from '@/features/teacher/onboarding/api';
import { getErrorMessage } from '@/lib/api/client';

export function QuickJoinTeacherScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore.use.user();

  const [qualification, setQualification] = React.useState('');
  const [experienceYears, setExperienceYears] = React.useState('');
  const [subjects, setSubjects] = React.useState<string[]>([]);
  const [classes, setClasses] = React.useState<string[]>([]);
  const [boards, setBoards] = React.useState<string[]>(['CBSE']);
  const [availability, setAvailability] = React.useState<string>('Flexible');
  const [monthlyFee, setMonthlyFee] = React.useState('3500');
  const [radiusKm, setRadiusKm] = React.useState('3');
  const [location, setLocation] = React.useState<LocationValue>({
    locality: '',
    latitude: '',
    longitude: '',
    locationAddress: '',
    addressLabel: 'Home',
  });
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    if (!qualification) {
      showMessage({ message: 'Please select your highest qualification.', type: 'warning' });
      return;
    }
    if (!experienceYears) {
      showMessage({ message: 'Please select your teaching experience.', type: 'warning' });
      return;
    }
    if (subjects.length === 0 || classes.length === 0 || boards.length === 0) {
      showMessage({ message: 'Select at least 1 subject, class, and board.', type: 'warning' });
      return;
    }
    const latNum = Number(location.latitude);
    const lngNum = Number(location.longitude);
    if (!location.locality.trim() || !Number.isFinite(latNum) || !Number.isFinite(lngNum) || !location.latitude.trim()) {
      showMessage({ message: 'Please pin your teaching area on the map.', type: 'warning' });
      return;
    }
    const feeNum = Math.max(500, Math.round(Number(monthlyFee) || 3500));
    const classFeeMatrix = classes.flatMap(studentClass =>
      boards.map(board => ({ studentClass, board, monthlyFee: feeNum })),
    );

    setSaving(true);
    try {
      await saveTeacherOnboarding({
        name: (user?.name || 'Teacher').trim(),
        email: user?.email,
        mobile: user?.phone || '',
        gender: (user as { gender?: 'male' | 'female' | 'other' } | null)?.gender || 'male',
        qualification,
        experienceYears,
        primarySubject: subjects.join(', '),
        classLevels: classes.join(', '),
        boards: boards.join(', '),
        availability,
        expectedMonthlyFee: `₹${feeNum} / month`,
        teachingSchedule: 'mon_sat',
        classFeeMatrix,
        locality: location.locality.trim(),
        latitude: latNum,
        longitude: lngNum,
        locationAddress: location.locationAddress.trim(),
        serviceRadiusKm: Number(radiusKm) || 3,
      });
      setActiveAppMode('teacher');
      showMessage({ message: 'Teacher profile ready! Welcome aboard.', type: 'success' });
      router.replace('/');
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
        <Pressable style={styles.backBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <ArrowLeft width={18} height={18} color="#FFFFFF" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Join as a Teacher</Text>
          <Text style={styles.topSub}>Quick setup — your basic info is pre-filled</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <VerifiedAccountCard name={user?.name} phone={user?.phone} email={user?.email} />

        <SectionCard step="1" title="Teaching Profile" sub="Qualification, experience & subjects you teach">
          <Text style={styles.label}>Qualification *</Text>
          <ChipRow options={QUALIFICATION_OPTIONS} selected={qualification} onSelect={setQualification} />
          <Text style={styles.label}>Experience *</Text>
          <ChipRow options={EXPERIENCE_OPTIONS} selected={experienceYears} onSelect={setExperienceYears} />
          <Text style={styles.label}>Subjects *</Text>
          <ChipRow options={SUBJECT_OPTIONS} selected={subjects} onSelect={s => setSubjects(prev => toggleInList(prev, s))} />
        </SectionCard>

        <SectionCard step="2" title="Classes, Boards & Fee" sub="Choose who you teach & starting monthly fee">
          <Text style={styles.label}>Classes *</Text>
          <ChipRow options={CLASS_OPTIONS} selected={classes} onSelect={c => setClasses(prev => toggleInList(prev, c))} />
          <Text style={styles.label}>Boards *</Text>
          <ChipRow options={BOARD_OPTIONS} selected={boards} onSelect={b => setBoards(prev => toggleInList(prev, b))} />
          <Text style={styles.label}>Preferred Timing</Text>
          <ChipRow options={AVAILABILITY_OPTIONS} selected={availability} onSelect={setAvailability} />
          <Text style={styles.label}>Base Monthly Fee (₹)</Text>
          <TextInput
            value={monthlyFee}
            onChangeText={t => setMonthlyFee(t.replace(/\D/g, '').slice(0, 5))}
            keyboardType="number-pad"
            placeholder="e.g. 3500"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
        </SectionCard>

        <SectionCard step="3" title="Teaching Area (GPS)" sub="Pin where you can take home tuition classes">
          <LocationPickerCard
            value={location}
            variant="light"
            radiusKm={radiusKm}
            onRadiusChange={setRadiusKm}
            onChange={setLocation}
          />
        </SectionCard>

        <Pressable
          style={({ pressed }) => [styles.ctaBtn, pressed && { opacity: 0.9 }, saving && { opacity: 0.65 }]}
          onPress={() => void handleSave()}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator size="small" color="#FFFFFF" />
            : <Text style={styles.ctaText}>Save & Open Teacher Dashboard</Text>}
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
