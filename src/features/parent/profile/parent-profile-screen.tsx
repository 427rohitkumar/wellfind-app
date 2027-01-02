import type { ParentRequirement } from '../onboarding/api';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import * as React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Camera, LogOut, Pencil } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { AppModeSwitcherCard } from '@/features/auth/components/app-mode-switcher-card';
import { signOut, useAuthStore } from '@/features/auth/use-auth-store';
import { StudyModeEntryCard } from '@/features/parent/study-mode/study-mode-entry-card';
import { DEFAULT_PARENT_AVATAR, DEFAULT_STUDENT_AVATAR } from '@/features/teacher/teacher-avatar';
import { getErrorMessage } from '@/lib/api/client';
import { getItem, setItem } from '@/lib/storage';
import { fetchParentRequirement, saveParentRequirement } from '../onboarding/api';
import { EditAcademicModal, EditLocationModal, EditPreferencesModal } from './profile-edit-modals';

function PinIcon({ color = '#0F766E', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

function QuickLocationCard({
  req,
  onChange,
}: {
  req: ParentRequirement | null;
  onChange: () => void;
}) {
  return (
    <Pressable style={styles.locCard} onPress={onChange} accessibilityRole="button" accessibilityLabel="Change location">
      <View style={styles.locIconWrap}>
        <PinIcon color="#0F766E" size={18} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.locLabel}>My Location</Text>
        <Text style={styles.locArea} numberOfLines={1}>{req?.locality || 'Set your area'}</Text>
        {req?.locationAddress
          ? <Text style={styles.locAddr} numberOfLines={1}>{req.locationAddress}</Text>
          : null}
      </View>
      <View style={styles.locChangeBtn}>
        <Text style={styles.locChangeText}>Change</Text>
      </View>
    </Pressable>
  );
}

function ProfileRow({ label, value, last }: { label: string; value?: string | null; last?: boolean }) {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || '—'}</Text>
    </View>
  );
}

function getSubjectsList(req: ParentRequirement | null): string[] {
  if (!req?.subjects)
    return [];
  return req.subjects
    .map(s => (typeof s === 'string' ? s : s?.subject || ''))
    .filter(Boolean);
}

function fmtGender(g?: string) {
  return g ? g.charAt(0).toUpperCase() + g.slice(1) : '—';
}

function ProfileHeroCard({
  displayName,
  phone,
  isStudent,
  req,
  avatarUri,
  onPickPhoto,
}: {
  displayName: string;
  phone?: string;
  isStudent: boolean;
  req: ParentRequirement | null;
  avatarUri: string | null;
  onPickPhoto: () => void;
}) {
  return (
    <View style={styles.heroCard}>
      <Pressable onPress={onPickPhoto} style={styles.avatarWrap}>
        <View style={styles.avatarRing}>
          {avatarUri
            ? <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
            : (
                <Image
                  source={isStudent ? DEFAULT_STUDENT_AVATAR : DEFAULT_PARENT_AVATAR}
                  style={styles.avatarImg}
                  resizeMode="cover"
                />
              )}
        </View>
        <View style={styles.camBadge}>
          <Camera size={13} color="#FFFFFF" />
        </View>
      </Pressable>

      <Text style={styles.profileName}>{displayName}</Text>

      <View style={styles.rolePill}>
        <Text style={styles.rolePillText}>{isStudent ? 'Student' : 'Parent'}</Text>
      </View>

      {phone ? <Text style={styles.phoneText}>{phone}</Text> : null}

      <Pressable onPress={onPickPhoto} hitSlop={6}>
        <Text style={styles.uploadLink}>{avatarUri ? 'Change photo' : 'Upload photo'}</Text>
      </Pressable>

      {(req?.studentClass || req?.board || req?.locality)
        ? (
            <View style={styles.quickStrip}>
              <View style={styles.quickItem}>
                <Text style={styles.quickVal} numberOfLines={1}>{req?.studentClass || '—'}</Text>
                <Text style={styles.quickLbl}>Class</Text>
              </View>
              <View style={styles.quickDivider} />
              <View style={styles.quickItem}>
                <Text style={styles.quickVal} numberOfLines={1}>{req?.board || '—'}</Text>
                <Text style={styles.quickLbl}>Board</Text>
              </View>
              <View style={styles.quickDivider} />
              <View style={styles.quickItem}>
                <Text style={styles.quickVal} numberOfLines={1}>{req?.locality || 'Patna'}</Text>
                <Text style={styles.quickLbl}>Area</Text>
              </View>
            </View>
          )
        : null}
    </View>
  );
}

function AcademicCard({
  req,
  isStudent,
  subjects,
  onEdit,
}: {
  req: ParentRequirement | null;
  isStudent: boolean;
  subjects: string[];
  onEdit: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Academic Profile</Text>
        <Pressable style={styles.editPill} onPress={onEdit}>
          <Pencil size={12} color="#0D9488" />
          <Text style={styles.editPillText}>Edit</Text>
        </Pressable>
      </View>

      <ProfileRow label="Class" value={req?.studentClass} />
      <ProfileRow label="School Board" value={req?.board} />
      <ProfileRow label={isStudent ? 'Gender' : 'Child\'s Gender'} value={fmtGender(req?.studentGender)} last={subjects.length === 0} />

      {subjects.length > 0
        ? (
            <View style={styles.chipsSection}>
              <Text style={styles.rowLabel}>Subjects</Text>
              <View style={styles.chipsWrap}>
                {subjects.map(s => (
                  <View key={s} style={styles.chip}>
                    <Text style={styles.chipText}>{s}</Text>
                  </View>
                ))}
              </View>
            </View>
          )
        : null}
    </View>
  );
}

function LearningPreferencesCard({
  req,
  onEdit,
}: {
  req: ParentRequirement | null;
  onEdit: () => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Learning Preferences</Text>
        <Pressable style={styles.editPill} onPress={onEdit}>
          <Pencil size={12} color="#0D9488" />
          <Text style={styles.editPillText}>Edit</Text>
        </Pressable>
      </View>

      <ProfileRow label="Monthly Budget" value={req?.budgetRange} />
      <ProfileRow label="Preferred Timing" value={req?.preferredTiming} />
      <ProfileRow label="Preferred Tutor" value={fmtGender(req?.preferredTeacherGender)} last={!req?.additionalNotes} />

      {req?.additionalNotes
        ? (
            <View style={styles.notesBox}>
              <Text style={styles.notesLabel}>Notes</Text>
              <Text style={styles.notesText}>{req.additionalNotes}</Text>
            </View>
          )
        : null}
    </View>
  );
}

export function ParentProfileScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore.use.user();
  const avatarKey = user?.id ? `parent_avatar_uri_${user.id}` : null;
  const [req, setReq] = React.useState<ParentRequirement | null>(null);
  const [avatarUri, setAvatarUri] = React.useState<string | null>(() => (avatarKey ? getItem<string>(avatarKey) : null));
  const [refreshing, setRefreshing] = React.useState(false);
  const [editSection, setEditSection] = React.useState<'none' | 'academic' | 'preferences' | 'location'>('none');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setAvatarUri(avatarKey ? getItem<string>(avatarKey) : null);
  }, [avatarKey]);

  const load = React.useCallback(async () => {
    try {
      const data = await fetchParentRequirement();
      setReq(data);
    }
    catch {
      // Keep existing state on error
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load]),
  );

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showMessage({ message: 'Please allow gallery access to upload a photo.', type: 'warning' });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.65,
      base64: true,
    });
    const asset = result.assets?.[0];
    if (!result.canceled && asset?.uri) {
      const nextUri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
      setAvatarUri(nextUri);
      if (avatarKey)
        void setItem(avatarKey, nextUri);
      showMessage({ message: 'Profile photo updated!', type: 'success' });
    }
  };

  const saveSectionPatch = async (patch: Partial<Omit<ParentRequirement, 'subjects'> & { subjects?: string[] }>, label: string) => {
    if (!req)
      return;
    setSaving(true);
    try {
      const merged = {
        ...req,
        ...patch,
        subjects: patch.subjects ?? getSubjectsList(req),
      };
      const res = await saveParentRequirement(merged);
      setReq(res.requirement);
      setEditSection('none');
      showMessage({ message: `${label} updated!`, type: 'success' });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  const isStudent = req?.lookingFor === 'self';
  const displayName = req?.name || user?.name || (isStudent ? 'Student' : 'Parent');
  const subjects = getSubjectsList(req);

  return (
    <Screen
      title="My Profile"
      subtitle={isStudent ? 'Your profile & learning preferences' : 'Your profile & child\'s learning details'}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }}
      bottomInset={insets.bottom + 70}
    >
      <ProfileHeroCard
        displayName={displayName}
        phone={req?.phoneNumber || user?.phone || undefined}
        isStudent={isStudent}
        req={req}
        avatarUri={avatarUri}
        onPickPhoto={() => void pickPhoto()}
      />

      <QuickLocationCard req={req} onChange={() => setEditSection('location')} />

      {!isStudent ? <StudyModeEntryCard /> : null}

      <AcademicCard
        req={req}
        isStudent={isStudent}
        subjects={subjects}
        onEdit={() => setEditSection('academic')}
      />

      <LearningPreferencesCard
        req={req}
        onEdit={() => setEditSection('preferences')}
      />

      <EditLocationModal
        visible={editSection === 'location'}
        req={req}
        saving={saving}
        onClose={() => setEditSection('none')}
        onSave={patch => void saveSectionPatch(patch, 'Location')}
      />
      <EditAcademicModal
        visible={editSection === 'academic'}
        req={req}
        isStudent={isStudent}
        saving={saving}
        onClose={() => setEditSection('none')}
        onSave={patch => void saveSectionPatch(patch, 'Academic profile')}
      />
      <EditPreferencesModal
        visible={editSection === 'preferences'}
        req={req}
        saving={saving}
        onClose={() => setEditSection('none')}
        onSave={patch => void saveSectionPatch(patch, 'Preferences')}
      />

      <View style={{ marginTop: 12, marginBottom: 12 }}>
        <AppModeSwitcherCard currentMode="student" />
      </View>

      <Pressable style={styles.signOutBtn} onPress={signOut}>
        <LogOut size={16} color="#DC2626" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 22,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarWrap: { position: 'relative', marginBottom: 12 },
  avatarRing: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#99F6E4',
  },
  avatarFallback: {
    width: 78,
    height: 78,
    borderRadius: 999,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: 78, height: 78, borderRadius: 999, backgroundColor: '#E2E8F0' },
  avatarInitial: { color: '#FFFFFF', fontSize: 28, fontWeight: '600' },
  camBadge: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: '#0D9488',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: { fontSize: 19, fontWeight: '600', color: '#0F172A', letterSpacing: -0.2 },
  rolePill: {
    marginTop: 6,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 999,
  },
  rolePillText: { fontSize: 11.5, fontWeight: '500', color: '#0F766E' },
  phoneText: { fontSize: 13, color: '#475569', fontWeight: '500', marginTop: 8, letterSpacing: 0.3 },
  uploadLink: { fontSize: 12, fontWeight: '500', color: '#0D9488', marginTop: 5 },
  quickStrip: {
    marginTop: 16,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 11,
  },
  quickItem: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  quickVal: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  quickLbl: { fontSize: 11, fontWeight: '400', color: '#64748B' },
  quickDivider: { width: 1, height: 24, backgroundColor: '#E2E8F0' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  cardTitle: { fontSize: 14.5, fontWeight: '600', color: '#0F172A' },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  editPillText: { fontSize: 11.5, fontWeight: '500', color: '#0D9488' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 14,
  },
  rowLast: { borderBottomWidth: 0, paddingBottom: 4 },
  rowLabel: { fontSize: 13, color: '#64748B', fontWeight: '400' },
  rowValue: { fontSize: 13, color: '#0F172A', fontWeight: '500', textAlign: 'right', flex: 1, lineHeight: 19 },
  chipsSection: { paddingTop: 10, gap: 8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  chipText: { fontSize: 12, fontWeight: '500', color: '#0F766E' },
  notesBox: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  notesLabel: { fontSize: 11.5, fontWeight: '500', color: '#64748B' },
  notesText: { fontSize: 12.5, color: '#334155', lineHeight: 18 },
  locCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: '#99F6E4',
    marginBottom: 14,
  },
  locIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locLabel: { fontSize: 10.5, fontWeight: '700', color: '#0F766E', textTransform: 'uppercase', letterSpacing: 0.4 },
  locArea: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  locAddr: { fontSize: 11.5, color: '#64748B', fontWeight: '500' },
  locChangeBtn: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#5EEAD4', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  locChangeText: { fontSize: 12, fontWeight: '700', color: '#0F766E' },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginBottom: 16,
  },
  signOutText: { fontSize: 13.5, fontWeight: '600', color: '#DC2626' },
});
