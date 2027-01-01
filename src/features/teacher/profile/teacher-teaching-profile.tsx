import type { TeacherOnboardingProfile, TeachingModeType, TeachingScheduleType } from '../onboarding/api';
import type { LocationValue } from '@/features/onboarding/components/location-picker-card';
import * as React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Close } from '@/components/ui/icons';
import { Badge, Card } from '@/components/wf';
import { getErrorMessage } from '@/lib/api/client';
import { fetchTeacherOnboarding, saveTeacherOnboarding } from '../onboarding/api';
import { LocationStepView } from '../onboarding/components/location-step-view';

const TEACHING_MODES: ReadonlyArray<{ key: TeachingModeType; label: string }> = [
  { key: 'offline', label: 'Offline Only' },
  { key: 'online', label: 'Online Only' },
  { key: 'both', label: 'Both (Online + Offline)' },
];

const SCHEDULE_OPTIONS: ReadonlyArray<{ key: TeachingScheduleType; label: string }> = [
  { key: 'mon_fri', label: 'Mon–Fri' },
  { key: 'mon_sat', label: 'Mon–Sat' },
  { key: 'mon_sun', label: 'Mon–Sun' },
  { key: 'alternate', label: 'Alternate' },
];

function formatTeachingMode(val?: TeachingModeType) {
  if (val === 'online')
    return 'Online Only';
  if (val === 'both')
    return 'Both (Online + Offline)';
  return 'Offline Only';
}

function formatSchedule(val?: string) {
  if (val === 'mon_fri')
    return 'Mon – Fri (5 days/wk)';
  if (val === 'mon_sat')
    return 'Mon – Sat (6 days/wk)';
  if (val === 'mon_sun')
    return 'Mon – Sun (7 days/wk)';
  if (val === 'alternate')
    return 'Alternate Days (3 days/wk)';
  return val || '—';
}

function splitCsv(val?: string | string[] | null): string[] {
  if (!val)
    return [];
  if (Array.isArray(val))
    return val.map(s => String(s).trim()).filter(Boolean);
  return String(val).split(',').map(s => s.trim()).filter(Boolean);
}

function ChipList({ items, tone = 'teal' }: { items: string[]; tone?: 'teal' | 'blue' | 'slate' }) {
  if (items.length === 0)
    return <Text style={styles.emptyVal}>—</Text>;
  return (
    <View style={styles.chipsWrap}>
      {items.map(item => (
        <View
          key={item}
          style={[
            styles.chip,
            tone === 'blue' && styles.chipBlue,
            tone === 'slate' && styles.chipSlate,
          ]}
        >
          <Text
            style={[
              styles.chipText,
              tone === 'blue' && styles.chipTextBlue,
              tone === 'slate' && styles.chipTextSlate,
            ]}
          >
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

function parseSavedAddress(rawAddr: string): { label: string; cleanAddress: string } {
  const trimmed = rawAddr.trim();
  const labelMatch = trimmed.match(/^\[([^\]]+)\]\s*(.*)$/);
  return {
    label: labelMatch?.[1] || 'Home',
    cleanAddress: labelMatch ? labelMatch[2] : trimmed,
  };
}

function EditTeachingDetailsModal({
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
  const [primarySubject, setPrimarySubject] = React.useState(profile.primarySubject || '');
  const [classLevels, setClassLevels] = React.useState(profile.classLevels || '');
  const [boards, setBoards] = React.useState(profile.boards || '');
  const [availability, setAvailability] = React.useState(profile.availability || '');
  const [teachingSchedule, setTeachingSchedule] = React.useState<TeachingScheduleType>(profile.teachingSchedule || 'mon_sat');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!visible)
      return;
    setQualification(profile.qualification || '');
    setExperienceYears(profile.experienceYears || '');
    setPrimarySubject(profile.primarySubject || '');
    setClassLevels(profile.classLevels || '');
    setBoards(profile.boards || '');
    setAvailability(profile.availability || '');
    setTeachingSchedule(profile.teachingSchedule || 'mon_sat');
  }, [visible, profile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: TeacherOnboardingProfile = {
        ...profile,
        qualification: qualification.trim(),
        experienceYears: experienceYears.trim(),
        primarySubject: primarySubject.trim(),
        classLevels: classLevels.trim(),
        boards: boards.trim(),
        availability: availability.trim(),
        teachingSchedule,
      };
      const res = await saveTeacherOnboarding(payload);
      onSaved(res.profile ?? payload);
      showMessage({ message: 'Teaching details updated!', type: 'success' });
      onClose();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>Edit Teaching Profile</Text>
            <Pressable style={styles.modalCloseBtn} onPress={onClose} hitSlop={8}>
              <Close size={16} color="#475569" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalForm}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Qualification</Text>
              <TextInput style={styles.fieldInput} value={qualification} onChangeText={setQualification} placeholder="e.g. B.Sc, M.Sc, B.Ed" placeholderTextColor="#94A3B8" />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Experience</Text>
              <TextInput style={styles.fieldInput} value={experienceYears} onChangeText={setExperienceYears} placeholder="e.g. 4 years" placeholderTextColor="#94A3B8" />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Subjects (comma separated)</Text>
              <TextInput style={styles.fieldInput} value={primarySubject} onChangeText={setPrimarySubject} placeholder="e.g. Maths, Science, English" placeholderTextColor="#94A3B8" />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Classes (comma separated)</Text>
              <TextInput style={styles.fieldInput} value={classLevels} onChangeText={setClassLevels} placeholder="e.g. Class 6, Class 7, Class 8" placeholderTextColor="#94A3B8" />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Boards (comma separated)</Text>
              <TextInput style={styles.fieldInput} value={boards} onChangeText={setBoards} placeholder="e.g. CBSE, ICSE, Bihar Board" placeholderTextColor="#94A3B8" />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Preferred Timing</Text>
              <TextInput style={styles.fieldInput} value={availability} onChangeText={setAvailability} placeholder="e.g. Evening (4 PM – 8 PM)" placeholderTextColor="#94A3B8" />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Weekly Schedule</Text>
              <View style={styles.modeEditWrap}>
                {SCHEDULE_OPTIONS.map((opt) => {
                  const active = teachingSchedule === opt.key;
                  return (
                    <Pressable key={opt.key} style={[styles.modePill, active && styles.modePillActive]} onPress={() => setTeachingSchedule(opt.key)}>
                      <Text style={[styles.modePillText, active && styles.modePillTextActive]}>{opt.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <Pressable style={styles.modalCancelBtn} disabled={saving} onPress={onClose}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.modalSaveBtn, saving && { opacity: 0.6 }]} disabled={saving} onPress={() => void handleSave()}>
              <Text style={styles.modalSaveText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function TeachingOverviewCard({
  profile,
  onProfileUpdated,
}: {
  profile: TeacherOnboardingProfile;
  onProfileUpdated?: (next: TeacherOnboardingProfile) => void;
}) {
  const subjects = splitCsv(profile.primarySubject);
  const classes = splitCsv(profile.classLevels);
  const boards = splitCsv(profile.boards);
  const fees = Array.isArray(profile.classFeeMatrix) ? profile.classFeeMatrix : [];
  const [editingMode, setEditingMode] = React.useState(false);
  const [savingMode, setSavingMode] = React.useState(false);
  const [editModalOpen, setEditModalOpen] = React.useState(false);

  const handleSelectMode = async (nextMode: TeachingModeType) => {
    if (nextMode === (profile.teachingMode ?? 'offline')) {
      setEditingMode(false);
      return;
    }
    setSavingMode(true);
    try {
      const res = await saveTeacherOnboarding({ ...profile, teachingMode: nextMode });
      onProfileUpdated?.(res.profile ?? { ...profile, teachingMode: nextMode });
      setEditingMode(false);
      showMessage({ message: `Teaching mode set to ${formatTeachingMode(nextMode)}.`, type: 'success' });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSavingMode(false);
    }
  };

  return (
    <Card>
      <View style={styles.statusHeader}>
        <Text style={styles.cardSubTitle}>Teaching &amp; Academic Details</Text>
        <Badge
          label={profile.isLiveOnMap ? 'Verified & Live' : 'Not Verified'}
          tone={profile.isLiveOnMap ? 'ok' : 'warn'}
        />
      </View>

      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Qualification</Text>
        <Text style={styles.infoValue}>{profile.qualification || '—'}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Experience</Text>
        <Text style={styles.infoValue}>{profile.experienceYears || '—'}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Weekly Schedule</Text>
        <Text style={styles.infoValue}>{formatSchedule(profile.teachingSchedule)}</Text>
      </View>
      <View style={styles.modeSection}>
        <View style={styles.modeHeaderRow}>
          <Text style={styles.infoLabel}>Teaching Mode</Text>
          <View style={styles.modeRightRow}>
            <Text style={[styles.infoValue, { color: '#338A84' }]}>{formatTeachingMode(profile.teachingMode)}</Text>
            <Pressable
              style={styles.modeEditBtn}
              onPress={() => setEditingMode(v => !v)}
              hitSlop={6}
            >
              <Text style={styles.modeEditText}>{editingMode ? 'Done' : 'Edit'}</Text>
            </Pressable>
          </View>
        </View>
        {editingMode
          ? (
              <View style={styles.modeEditWrap}>
                {TEACHING_MODES.map((m) => {
                  const active = (profile.teachingMode ?? 'offline') === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      disabled={savingMode}
                      style={[styles.modePill, active && styles.modePillActive, savingMode && { opacity: 0.6 }]}
                      onPress={() => void handleSelectMode(m.key)}
                    >
                      <Text style={[styles.modePillText, active && styles.modePillTextActive]}>{m.label}</Text>
                    </Pressable>
                  );
                })}
                {(profile.teachingMode ?? 'offline') === 'online'
                  ? <Text style={styles.modeOnlineHint}>Exact home-visit distance is optional in Online Only mode.</Text>
                  : null}
              </View>
            )
          : null}
      </View>
      {profile.availability
        ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Preferred Timing</Text>
              <Text style={styles.infoValue}>{profile.availability}</Text>
            </View>
          )
        : null}

      <View style={styles.chipSection}>
        <Text style={styles.sectionLabel}>Subjects You Teach</Text>
        <ChipList items={subjects} tone="blue" />
      </View>

      <View style={styles.chipSection}>
        <Text style={styles.sectionLabel}>Classes You Teach</Text>
        <ChipList items={classes} tone="teal" />
      </View>

      <View style={styles.chipSection}>
        <Text style={styles.sectionLabel}>Boards</Text>
        <ChipList items={boards} tone="slate" />
      </View>

      {fees.length > 0
        ? (
            <View style={styles.feeSection}>
              <Text style={styles.sectionLabel}>Class &amp; Board Monthly Fees</Text>
              {fees.map(f => (
                <View key={`${f.studentClass}-${f.board}`} style={styles.feeRow}>
                  <Text style={styles.feeLeft}>
                    {f.studentClass}
                    {' · '}
                    {f.board}
                  </Text>
                  <Text style={styles.feeRight}>
                    ₹
                    {f.monthlyFee}
                    /mo
                  </Text>
                </View>
              ))}
            </View>
          )
        : null}

      <Pressable style={styles.editProfileCta} onPress={() => setEditModalOpen(true)}>
        <Text style={styles.editProfileCtaText}>Edit Teaching Details</Text>
      </Pressable>

      <EditTeachingDetailsModal
        visible={editModalOpen}
        profile={profile}
        onClose={() => setEditModalOpen(false)}
        onSaved={next => onProfileUpdated?.(next)}
      />
    </Card>
  );
}

export function LocationDetailsCard({
  profile,
  onProfileUpdated,
}: {
  profile: TeacherOnboardingProfile;
  onProfileUpdated?: (next: TeacherOnboardingProfile) => void;
}) {
  const { label: addrLabel, cleanAddress } = parseSavedAddress(profile.locationAddress || '');
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [draftLoc, setDraftLoc] = React.useState<LocationValue>({
    locality: profile.locality || '',
    latitude: profile.latitude != null ? String(profile.latitude) : '',
    longitude: profile.longitude != null ? String(profile.longitude) : '',
    locationAddress: cleanAddress,
    addressLabel: addrLabel,
  });
  const [draftRadius, setDraftRadius] = React.useState(String(profile.serviceRadiusKm ?? 5));

  const openEditor = () => {
    const parsed = parseSavedAddress(profile.locationAddress || '');
    setDraftLoc({
      locality: profile.locality || '',
      latitude: profile.latitude != null ? String(profile.latitude) : '',
      longitude: profile.longitude != null ? String(profile.longitude) : '',
      locationAddress: parsed.cleanAddress,
      addressLabel: parsed.label,
    });
    setDraftRadius(String(profile.serviceRadiusKm ?? 5));
    setEditorOpen(true);
  };

  const handleSaveLocation = async () => {
    setSaving(true);
    try {
      const latNum = Number(draftLoc.latitude);
      const lngNum = Number(draftLoc.longitude);
      const radNum = Math.max(0.5, Number(draftRadius) || 5);
      const labelPrefix = draftLoc.addressLabel ? `[${draftLoc.addressLabel}] ` : '';
      const formattedAddress = `${labelPrefix}${draftLoc.locationAddress.trim()}`.trim();
      const payload: TeacherOnboardingProfile = {
        ...profile,
        locality: draftLoc.locality.trim(),
        latitude: Number.isFinite(latNum) && draftLoc.latitude.trim() ? latNum : profile.latitude,
        longitude: Number.isFinite(lngNum) && draftLoc.longitude.trim() ? lngNum : profile.longitude,
        locationAddress: formattedAddress,
        serviceRadiusKm: radNum,
      };
      const res = await saveTeacherOnboarding(payload);
      onProfileUpdated?.(res.profile ?? payload);
      showMessage({ message: 'Location & radius updated!', type: 'success' });
      setEditorOpen(false);
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <View style={styles.statusHeader}>
        <Text style={styles.cardSubTitle}>Location &amp; Coverage</Text>
        <View style={styles.labelBadge}>
          <Text style={styles.labelBadgeText}>{addrLabel}</Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Area / Locality</Text>
        <Text style={styles.infoValue}>{profile.locality || '—'}</Text>
      </View>

      {cleanAddress
        ? (
            <View style={styles.addrBlock}>
              <Text style={styles.infoLabel}>Detailed Address</Text>
              <Text style={styles.addrText}>{cleanAddress}</Text>
            </View>
          )
        : null}

      <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 4 }]}>
        <Text style={styles.infoLabel}>Traveling Radius</Text>
        <Text style={[styles.infoValue, { color: '#0D9488' }]}>
          {profile.serviceRadiusKm ? `${profile.serviceRadiusKm} km` : '—'}
        </Text>
      </View>

      <Pressable style={styles.editProfileCta} onPress={openEditor}>
        <Text style={styles.editProfileCtaText}>Update Location &amp; Radius</Text>
      </Pressable>

      <Modal visible={editorOpen} animationType="slide" onRequestClose={() => setEditorOpen(false)}>
        <SafeAreaView style={styles.fullModalSafe} edges={['top', 'bottom']}>
          <LocationStepView
            location={draftLoc}
            radiusKm={draftRadius}
            completeLabel="Save Location"
            pinRole="teacher"
            submitting={saving}
            onLocationChange={setDraftLoc}
            onRadiusChange={setDraftRadius}
            onBack={() => setEditorOpen(false)}
            onComplete={() => void handleSaveLocation()}
          />
        </SafeAreaView>
      </Modal>
    </Card>
  );
}

export function TeacherTeachingProfileSection({
  onEmailResolved,
}: {
  onEmailResolved?: (email: string) => void;
}) {
  const [profile, setProfile] = React.useState<TeacherOnboardingProfile | null>(null);

  React.useEffect(() => {
    let active = true;
    fetchTeacherOnboarding()
      .then((p) => {
        if (!active || !p)
          return;
        setProfile(p);
        if (p.email && !p.email.includes('@phone.') && onEmailResolved) {
          onEmailResolved(p.email);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [onEmailResolved]);

  if (!profile)
    return null;

  return (
    <View style={styles.stack}>
      <TeachingOverviewCard profile={profile} onProfileUpdated={setProfile} />
      <LocationDetailsCard profile={profile} onProfileUpdated={setProfile} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  cardSubTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  infoLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  infoValue: { fontSize: 13, color: '#0F172A', fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  modeSection: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 8 },
  modeHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  modeRightRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  modeEditBtn: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  modeEditText: { fontSize: 11, fontWeight: '700', color: '#338A84' },
  modeEditWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modePill: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  modePillActive: { backgroundColor: '#338A84', borderColor: '#338A84' },
  modePillText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  modePillTextActive: { color: '#FFFFFF' },
  modeOnlineHint: { width: '100%', fontSize: 11, color: '#0F766E', fontWeight: '600', marginTop: 2 },
  chipSection: { paddingTop: 10, gap: 6 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: '#475569' },
  emptyVal: { fontSize: 13, color: '#94A3B8' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  chipBlue: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  chipSlate: { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
  chipText: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  chipTextBlue: { color: '#1D4ED8' },
  chipTextSlate: { color: '#334155' },
  feeSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 6,
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  feeLeft: { fontSize: 12.5, fontWeight: '600', color: '#334155' },
  feeRight: { fontSize: 13, fontWeight: '800', color: '#0D9488' },
  labelBadge: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  labelBadgeText: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  addrBlock: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 3,
  },
  addrText: { fontSize: 12.5, fontWeight: '600', color: '#0F172A', lineHeight: 18 },
  editProfileCta: {
    marginTop: 12,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  editProfileCtaText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F766E',
  },
  fullModalSafe: { flex: 1, backgroundColor: '#0F1C34' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 12,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalForm: { gap: 12, paddingBottom: 8 },
  fieldGroup: { gap: 5 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  fieldInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  modalFooter: { flexDirection: 'row', gap: 10, paddingTop: 4 },
  modalCancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCancelText: { fontSize: 13.5, fontWeight: '700', color: '#475569' },
  modalSaveBtn: {
    flex: 1.4,
    backgroundColor: '#0F766E',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSaveText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
});
