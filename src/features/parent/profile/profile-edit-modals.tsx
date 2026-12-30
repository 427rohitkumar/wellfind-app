import type { ParentRequirement } from '../onboarding/api';
import type { SavedAddressDraft } from '@/features/onboarding/components/full-screen-map-modal';
import * as Location from 'expo-location';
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

import { Close } from '@/components/ui/icons';
import { FullScreenMapModal } from '@/features/onboarding/components/full-screen-map-modal';
import {
  BOARD_OPTIONS,
  CLASS_OPTIONS,
  getBudgetOptionsForClassAndBoard,
  SUBJECT_OPTIONS,
  TIMING_OPTIONS,
} from '@/features/onboarding/constants';

function extractSubjects(req: ParentRequirement | null): string[] {
  if (!req?.subjects)
    return [];
  return req.subjects.map(s => (typeof s === 'string' ? s : s?.subject || '')).filter(Boolean);
}

function SheetShell({
  visible,
  title,
  subtitle,
  saving,
  saveLabel = 'Save Changes',
  onClose,
  onSave,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  saving: boolean;
  saveLabel?: string;
  onClose: () => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.headRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.title}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
              <Close color="#475569" size={18} />
            </Pressable>
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} disabled={saving} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.saveBtn, saving && styles.disabled]} disabled={saving} onPress={onSave}>
              <Text style={styles.saveText}>{saving ? 'Saving...' : saveLabel}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function SingleChipRow<T extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: readonly T[];
  value: string;
  onSelect: (v: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chipsWrap}>
        {options.map((opt) => {
          const active = value === opt;
          return (
            <Pressable key={opt} style={[styles.chip, active && styles.chipActive]} onPress={() => onSelect(opt)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function AcademicFormBody({
  isStudent,
  studentClass,
  board,
  gender,
  subjects,
  onClass,
  onBoard,
  onGender,
  onToggleSubject,
}: {
  isStudent: boolean;
  studentClass: string;
  board: string;
  gender: 'male' | 'female' | 'other';
  subjects: string[];
  onClass: (v: string) => void;
  onBoard: (v: string) => void;
  onGender: (v: 'male' | 'female' | 'other') => void;
  onToggleSubject: (s: string) => void;
}) {
  return (
    <>
      <SingleChipRow label="Class" options={CLASS_OPTIONS} value={studentClass} onSelect={onClass} />
      <SingleChipRow label="School Board" options={BOARD_OPTIONS} value={board} onSelect={onBoard} />
      <View style={styles.field}>
        <Text style={styles.label}>{isStudent ? 'Gender' : 'Child\'s Gender'}</Text>
        <View style={styles.chipsWrap}>
          {(['male', 'female', 'other'] as const).map(g => (
            <Pressable key={g} style={[styles.chip, gender === g && styles.chipActive]} onPress={() => onGender(g)}>
              <Text style={[styles.chipText, gender === g && styles.chipTextActive]}>
                {g.charAt(0).toUpperCase() + g.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Subjects</Text>
        <View style={styles.chipsWrap}>
          {SUBJECT_OPTIONS.map((subj) => {
            const active = subjects.includes(subj);
            return (
              <Pressable key={subj} style={[styles.chip, active && styles.chipActive]} onPress={() => onToggleSubject(subj)}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{subj}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </>
  );
}

export function EditAcademicModal({
  visible,
  req,
  isStudent,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  req: ParentRequirement | null;
  isStudent: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (patch: { studentClass: string; board: string; studentGender: 'male' | 'female' | 'other'; subjects: string[] }) => void;
}) {
  const [studentClass, setStudentClass] = React.useState(req?.studentClass || '');
  const [board, setBoard] = React.useState(req?.board || '');
  const [gender, setGender] = React.useState<'male' | 'female' | 'other'>(req?.studentGender || 'male');
  const [subjects, setSubjects] = React.useState<string[]>(() => extractSubjects(req));

  React.useEffect(() => {
    if (visible) {
      setStudentClass(req?.studentClass || '');
      setBoard(req?.board || '');
      setGender(req?.studentGender || 'male');
      setSubjects(extractSubjects(req));
    }
  }, [visible, req]);

  const toggleSubject = (subj: string) => {
    setSubjects(prev => (prev.includes(subj) ? prev.filter(x => x !== subj) : [...prev, subj]));
  };

  return (
    <SheetShell
      visible={visible}
      title="Edit Academic Profile"
      subtitle="Update class, board, gender & subjects"
      saving={saving}
      onClose={onClose}
      onSave={() => onSave({ studentClass, board, studentGender: gender, subjects })}
    >
      <AcademicFormBody
        isStudent={isStudent}
        studentClass={studentClass}
        board={board}
        gender={gender}
        subjects={subjects}
        onClass={setStudentClass}
        onBoard={setBoard}
        onGender={setGender}
        onToggleSubject={toggleSubject}
      />
    </SheetShell>
  );
}

export function EditPreferencesModal({
  visible,
  req,
  saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  req: ParentRequirement | null;
  saving: boolean;
  onClose: () => void;
  onSave: (patch: { budgetRange: string; preferredTiming: string; preferredTeacherGender: 'male' | 'female' | 'any'; additionalNotes: string }) => void;
}) {
  const budgetOptions = React.useMemo(
    () => getBudgetOptionsForClassAndBoard(req?.studentClass || '', req?.board || ''),
    [req?.studentClass, req?.board],
  );
  const [budgetRange, setBudgetRange] = React.useState(req?.budgetRange || '');
  const [preferredTiming, setPreferredTiming] = React.useState(req?.preferredTiming || '');
  const [preferredGender, setPreferredGender] = React.useState<'male' | 'female' | 'any'>(req?.preferredTeacherGender || 'any');
  const [notes, setNotes] = React.useState(req?.additionalNotes || '');

  React.useEffect(() => {
    if (visible) {
      setBudgetRange(req?.budgetRange || '');
      setPreferredTiming(req?.preferredTiming || '');
      setPreferredGender(req?.preferredTeacherGender || 'any');
      setNotes(req?.additionalNotes || '');
    }
  }, [visible, req]);

  return (
    <SheetShell
      visible={visible}
      title="Edit Learning Preferences"
      subtitle="Budget, timing & preferred tutor"
      saving={saving}
      onClose={onClose}
      onSave={() => onSave({ budgetRange, preferredTiming, preferredTeacherGender: preferredGender, additionalNotes: notes.trim() })}
    >
      <SingleChipRow label="Monthly Budget" options={budgetOptions} value={budgetRange} onSelect={setBudgetRange} />
      <SingleChipRow label="Preferred Timing" options={TIMING_OPTIONS.map(t => t.label)} value={preferredTiming} onSelect={setPreferredTiming} />
      <View style={styles.field}>
        <Text style={styles.label}>Preferred Tutor</Text>
        <View style={styles.chipsWrap}>
          {(['any', 'female', 'male'] as const).map(g => (
            <Pressable key={g} style={[styles.chip, preferredGender === g && styles.chipActive]} onPress={() => setPreferredGender(g)}>
              <Text style={[styles.chipText, preferredGender === g && styles.chipTextActive]}>
                {g === 'any' ? 'Any' : g.charAt(0).toUpperCase() + g.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Notes (Optional)</Text>
        <TextInput
          style={styles.textArea}
          value={notes}
          onChangeText={setNotes}
          placeholder="Any specific requirement for tutor..."
          placeholderTextColor="#94A3B8"
          multiline
          maxLength={300}
        />
      </View>
    </SheetShell>
  );
}

export function EditLocationModal({
  visible,
  req,
  saving: _saving,
  onClose,
  onSave,
}: {
  visible: boolean;
  req: ParentRequirement | null;
  saving: boolean;
  onClose: () => void;
  onSave: (patch: { locality: string; latitude: number | null; longitude: number | null; locationAddress: string }) => void;
}) {
  const [locating, setLocating] = React.useState(false);
  const initialLat = typeof req?.latitude === 'number' && Number.isFinite(req.latitude) ? req.latitude : 25.5941;
  const initialLng = typeof req?.longitude === 'number' && Number.isFinite(req.longitude) ? req.longitude : 85.1376;

  const handleUseGps = async (): Promise<{ lat: number; lng: number; locality?: string; landmark?: string } | null> => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted)
        return null;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      let locality = '';
      let landmark = '';
      const geo = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }).catch(() => []);
      if (geo[0]) {
        locality = geo[0].subregion || geo[0].district || geo[0].city || '';
        landmark = [geo[0].name, geo[0].street, geo[0].district, geo[0].city].filter(Boolean).join(', ');
      }
      return { lat, lng, locality, landmark };
    }
    catch {
      return null;
    }
    finally {
      setLocating(false);
    }
  };

  const handleConfirmPin = (draft: SavedAddressDraft) => {
    const lat = Number(draft.latitude);
    const lng = Number(draft.longitude);
    onSave({
      locality: draft.locality.trim(),
      latitude: Number.isFinite(lat) && draft.latitude ? lat : null,
      longitude: Number.isFinite(lng) && draft.longitude ? lng : null,
      locationAddress: draft.locationAddress.trim(),
    });
  };

  return (
    <FullScreenMapModal
      visible={visible}
      initialLat={initialLat}
      initialLng={initialLng}
      initialLocality={req?.locality || ''}
      initialLandmark={req?.locationAddress || ''}
      initialLabel="Home"
      locating={locating}
      confirmLabel="Update Location"
      onUseGps={handleUseGps}
      onClose={onClose}
      onSave={handleConfirmPin}
    />
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.48)', justifyContent: 'flex-end' },
  dismissArea: { flex: 1 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '84%', paddingBottom: 18 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginTop: 10 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 18, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 10 },
  title: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  body: { padding: 18, gap: 16 },
  field: { gap: 8 },
  label: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  chipActive: { backgroundColor: '#0F766E', borderColor: '#0F766E' },
  chipText: { fontSize: 12.5, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  textArea: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 74,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0F172A',
  },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  cancelBtn: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  saveBtn: { flex: 1.5, height: 46, borderRadius: 12, backgroundColor: '#0F766E', alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  disabled: { opacity: 0.6 },
});
