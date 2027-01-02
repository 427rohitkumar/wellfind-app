import type { TeacherOnboardingProfile } from '../onboarding/api';
import type { LocationValue } from '@/features/onboarding/components/location-picker-card';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  Award,
  Camera,
  ChevronRight,
  ClipboardList,
  Clock,
  LogOut,
  Pencil,
  ShieldCheck,
  Trash,
  UserRound,
  Users,
  Wallet,
} from '@/components/ui/icons';
import { Badge, Screen } from '@/components/wf';
import { getUserAppRoles, setActiveAppMode } from '@/features/auth/active-app-mode';
import { addAppRoleRequest } from '@/features/auth/api';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { useSignOut } from '@/features/auth/use-sign-out';
import {
  useDeleteAvatar,
  useMyProfile,
  useUpdateProfile,
  useUploadAvatar,
} from '@/features/profile/profile-api';
import { KycUploadSection } from '@/features/teacher/home/go-live-plan-card';
import { getErrorMessage } from '@/lib/api/client';

import { fetchTeacherOnboarding, saveTeacherOnboarding } from '../onboarding/api';
import { LocationStepView } from '../onboarding/components/location-step-view';
import { getDefaultTeacherAvatar } from '../teacher-avatar';
import {
  BasicInfoModal,
  BioHighlightModal,
  ClassFeesModal,
  ModeScheduleModal,
  QualificationModal,
  SimpleInfoSheet,
  SubjectsClassesModal,
} from './teacher-profile-edit-modals';

function LocationPinIcon({ size = 17, color = '#2563EB' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

type ActiveSheet
  = | null
    | 'basic'
    | 'bio'
    | 'qualification'
    | 'subjects'
    | 'schedule'
    | 'fees'
    | 'location'
    | 'kyc'
    | 'plan';

function getImagePicker(): any {
  try {
    return require('expo-image-picker');
  }
  catch {
    return null;
  }
}

function parseSavedAddress(rawAddr: string): { label: string; cleanAddress: string } {
  const trimmed = rawAddr.trim();
  const labelMatch = trimmed.match(/^\[([^\]]+)\]\s*(.*)$/);
  return {
    label: labelMatch?.[1] || 'Home',
    cleanAddress: labelMatch ? labelMatch[2] : trimmed,
  };
}

function formatModeShort(val?: string) {
  if (val === 'online')
    return 'Online';
  if (val === 'both')
    return 'Online + Offline';
  return 'Offline';
}

function formatScheduleShort(val?: string) {
  if (val === 'mon_fri')
    return 'Mon–Fri';
  if (val === 'mon_sun')
    return 'Mon–Sun';
  if (val === 'alternate')
    return 'Alternate';
  return 'Mon–Sat';
}

function summarizeFees(profile: TeacherOnboardingProfile | null): string {
  const fees = Array.isArray(profile?.classFeeMatrix) ? profile.classFeeMatrix : [];
  if (fees.length === 0)
    return 'Not set yet — tap to add rates';
  const nums = fees.map(f => Number(f.monthlyFee) || 0).filter(n => n > 0);
  if (nums.length === 0)
    return `${fees.length} rate(s) configured`;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const range = min === max ? `₹${min}/mo` : `₹${min}–₹${max}/mo`;
  return `${range} · ${fees.length} class${fees.length > 1 ? 'es' : ''}`;
}

function computeCompletion(input: {
  avatarUrl: string | null | undefined;
  fullName: string;
  email: string;
  onboarding: TeacherOnboardingProfile | null;
}) {
  const { avatarUrl, fullName, email, onboarding } = input;
  const checks = [
    { label: 'Photo', done: Boolean(avatarUrl) },
    { label: 'Basic Info', done: Boolean(fullName.trim() && email.trim() && !email.includes('@phone.')) },
    { label: 'Qualification', done: Boolean(onboarding?.qualification) },
    { label: 'Subjects', done: Boolean(onboarding?.primarySubject && onboarding?.classLevels) },
    { label: 'Fees', done: Boolean(Array.isArray(onboarding?.classFeeMatrix) && onboarding.classFeeMatrix.length > 0) },
    { label: 'Location', done: Boolean(onboarding?.locality && onboarding?.latitude != null) },
    {
      label: 'KYC',
      done: Boolean(
        (onboarding?.kyc?.aadhaarStatus === 'uploaded' || onboarding?.kyc?.aadhaarStatus === 'verified')
        && (onboarding?.kyc?.qualificationStatus === 'uploaded' || onboarding?.kyc?.qualificationStatus === 'verified'),
      ),
    },
    { label: 'Plan', done: Boolean(onboarding?.isLiveOnMap) },
  ];
  const doneCount = checks.filter(c => c.done).length;
  const percent = Math.round((doneCount / checks.length) * 100);
  const missing = checks.filter(c => !c.done).map(c => c.label);
  return { percent, missing };
}

function mapParamToSheet(tab?: string): ActiveSheet {
  if (tab === 'basic')
    return 'basic';
  if (tab === 'teaching')
    return 'subjects';
  if (tab === 'location')
    return 'location';
  if (tab === 'kyc')
    return 'kyc';
  return null;
}

async function pickAndUploadAvatar(mutateAsync: (fd: FormData) => Promise<unknown>) {
  const picker = getImagePicker();
  if (!picker)
    return;
  const perm = await picker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    showMessage({ message: 'Please allow gallery access.', type: 'warning' });
    return;
  }
  const res = await picker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
  });
  const asset = res.assets?.[0];
  if (res.canceled || !asset?.uri)
    return;
  const fd = new FormData();
  fd.append('purpose', 'avatar');
  fd.append('file', {
    uri: asset.uri,
    name: asset.fileName || `avatar-${Date.now()}.jpg`,
    type: asset.mimeType || 'image/jpeg',
  } as unknown as Blob);
  await mutateAsync(fd);
  showMessage({ message: 'Profile photo updated!', type: 'success' });
}

function HeroProfileCard({
  name,
  phone,
  gender,
  avatarUrl,
  isLive,
  uploading,
  percent,
  missing,
  onPickPhoto,
  onRemovePhoto,
}: {
  name: string;
  phone: string;
  gender?: string | null;
  avatarUrl?: string | null;
  isLive: boolean;
  uploading: boolean;
  percent: number;
  missing: string[];
  onPickPhoto: () => void;
  onRemovePhoto: () => void;
}) {
  return (
    <View style={styles.heroCard}>
      <View style={styles.heroTop}>
        <Pressable onPress={onPickPhoto} disabled={uploading} style={styles.avatarWrap}>
          <Image
            source={avatarUrl ? { uri: avatarUrl } : getDefaultTeacherAvatar(gender)}
            style={styles.avatarImg}
            resizeMode="cover"
          />
          <View style={styles.camBadge}>
            {uploading
              ? <ActivityIndicator size="small" color="#FFF" />
              : <Camera size={13} color="#FFF" />}
          </View>
        </Pressable>

        <View style={styles.heroInfo}>
          <Text style={styles.heroName} numberOfLines={1}>{name || 'Teacher'}</Text>
          <Text style={styles.heroPhone} numberOfLines={1}>{phone || 'Add phone number'}</Text>
          <View style={styles.heroBadges}>
            <View style={[styles.livePill, isLive ? styles.livePillOn : styles.livePillOff]}>
              <View style={[styles.liveDot, isLive ? styles.liveDotOn : styles.liveDotOff]} />
              <Text style={[styles.liveText, isLive ? styles.liveTextOn : styles.liveTextOff]}>
                {isLive ? 'Live on Map' : 'Plan Pending'}
              </Text>
            </View>
            {avatarUrl
              ? (
                  <Pressable onPress={onRemovePhoto} hitSlop={6}>
                    <Text style={styles.removePhotoText}>Remove photo</Text>
                  </Pressable>
                )
              : null}
          </View>
        </View>
      </View>

      <View style={styles.progressWrap}>
        <View style={styles.progressHead}>
          <Text style={styles.progressLabel}>Profile Completion</Text>
          <Text style={styles.progressPct}>{`${percent}%`}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${percent}%` }]} />
        </View>
        <Text style={styles.progressHint} numberOfLines={1}>
          {missing.length === 0
            ? 'All sections complete — ready for parents!'
            : `Next: ${missing.slice(0, 3).join(' · ')}${missing.length > 3 ? ` +${missing.length - 3}` : ''}`}
        </Text>
      </View>
    </View>
  );
}

function GroupSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.groupCard}>{children}</View>
    </View>
  );
}

function SettingRow({
  icon,
  iconBg = '#F0FDFA',
  title,
  value,
  badgeLabel,
  badgeTone,
  danger,
  last,
  onPress,
}: {
  icon: React.ReactNode;
  iconBg?: string;
  title: string;
  value?: string;
  badgeLabel?: string;
  badgeTone?: 'ok' | 'warn' | 'info';
  danger?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !last && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={[styles.rowIconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, danger && styles.rowTitleDanger]} numberOfLines={1}>
          {title}
        </Text>
        {value
          ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
          : null}
      </View>
      {badgeLabel ? <Badge label={badgeLabel} tone={badgeTone ?? 'info'} /> : null}
      <ChevronRight size={16} color={danger ? '#EF4444' : '#94A3B8'} />
    </Pressable>
  );
}

function TeacherLocationModal({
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
  const parsed = parseSavedAddress(profile.locationAddress || '');
  const [draftLoc, setDraftLoc] = React.useState<LocationValue>({
    locality: profile.locality || '',
    latitude: profile.latitude != null ? String(profile.latitude) : '',
    longitude: profile.longitude != null ? String(profile.longitude) : '',
    locationAddress: parsed.cleanAddress,
    addressLabel: parsed.label,
  });
  const [draftRadius, setDraftRadius] = React.useState(String(profile.serviceRadiusKm ?? 5));
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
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
      onSaved(res.profile ?? payload);
      showMessage({ message: 'Location & radius updated!', type: 'success' });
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
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.fullModalSafe} edges={['top', 'bottom']}>
        <LocationStepView
          location={draftLoc}
          radiusKm={draftRadius}
          completeLabel="Save Location"
          pinRole="teacher"
          submitting={saving}
          onLocationChange={setDraftLoc}
          onRadiusChange={setDraftRadius}
          onBack={onClose}
          onComplete={() => void handleSave()}
        />
      </SafeAreaView>
    </Modal>
  );
}

function PlanDetailsBody({ profile }: { profile: TeacherOnboardingProfile | null }) {
  const isLive = Boolean(profile?.isLiveOnMap);
  return (
    <View style={styles.planBox}>
      <View style={styles.planRow}>
        <Text style={styles.planBoxTitle}>Map Visibility</Text>
        <Badge label={isLive ? 'Active' : 'Inactive'} tone={isLive ? 'ok' : 'warn'} />
      </View>
      <Text style={styles.planBoxText}>
        {isLive
          ? `Your profile is live on the Parent Map (${profile?.planType === '1_year' ? '6 Months Plan' : '3 Months Plan'}).`
          : 'Activate your 3-month (₹299) or 6-month (₹499) plan from the Dashboard to appear on the Parent Map.'}
      </Text>
      <View style={[styles.planRow, styles.planRowBorder]}>
        <Text style={styles.planMetaLabel}>Teaching Mode</Text>
        <Badge
          label={profile?.saasOptIn ? `In-App SaaS (+₹${profile.saasAddonFee ?? 200})` : 'Lead-Only'}
          tone={profile?.saasOptIn ? 'ok' : 'info'}
        />
      </View>
    </View>
  );
}

function ProfileModals({
  activeSheet,
  profile,
  fullName,
  gender,
  phone,
  email,
  savingBasic,
  onClose,
  onSaveBasic,
  onProfileSaved,
  onRefreshOnboarding,
}: {
  activeSheet: ActiveSheet;
  profile: TeacherOnboardingProfile | null;
  fullName: string;
  gender: string;
  phone: string;
  email: string;
  savingBasic: boolean;
  onClose: () => void;
  onSaveBasic: (name: string, nextGender: string) => void;
  onProfileSaved: (next: TeacherOnboardingProfile) => void;
  onRefreshOnboarding: () => void;
}) {
  return (
    <>
      {activeSheet === 'basic'
        ? (
            <BasicInfoModal
              visible
              initialName={fullName}
              initialGender={gender}
              phone={phone}
              email={email}
              saving={savingBasic}
              onClose={onClose}
              onSave={onSaveBasic}
            />
          )
        : null}
      {activeSheet === 'bio' && profile
        ? <BioHighlightModal visible profile={profile} onClose={onClose} onSaved={onProfileSaved} />
        : null}
      {activeSheet === 'qualification' && profile
        ? <QualificationModal visible profile={profile} onClose={onClose} onSaved={onProfileSaved} />
        : null}
      {activeSheet === 'subjects' && profile
        ? <SubjectsClassesModal visible profile={profile} onClose={onClose} onSaved={onProfileSaved} />
        : null}
      {activeSheet === 'schedule' && profile
        ? <ModeScheduleModal visible profile={profile} onClose={onClose} onSaved={onProfileSaved} />
        : null}
      {activeSheet === 'fees' && profile
        ? <ClassFeesModal visible profile={profile} onClose={onClose} onSaved={onProfileSaved} />
        : null}
      {activeSheet === 'location' && profile
        ? <TeacherLocationModal visible profile={profile} onClose={onClose} onSaved={onProfileSaved} />
        : null}
      {activeSheet === 'kyc'
        ? (
            <SimpleInfoSheet
              visible
              title="KYC Verification"
              subtitle="Upload Aadhaar & Qualification proof to build trust"
              onClose={onClose}
            >
              <KycUploadSection kyc={profile?.kyc} onUploaded={onRefreshOnboarding} />
            </SimpleInfoSheet>
          )
        : null}
      {activeSheet === 'plan'
        ? (
            <SimpleInfoSheet
              visible
              title="Plan & Map Visibility"
              subtitle="Manage your subscription status"
              onClose={onClose}
            >
              <PlanDetailsBody profile={profile} />
            </SimpleInfoSheet>
          )
        : null}
    </>
  );
}

function ProfileGroups({
  fullName,
  gender,
  onboarding,
  hasStudentRole,
  switchingRole,
  onSwitchRole,
  onOpenSheet,
  onOpenOnboardingSheet,
  onLogout,
  onDeleteAccount,
}: {
  fullName: string;
  gender: string;
  onboarding: TeacherOnboardingProfile | null;
  hasStudentRole: boolean;
  switchingRole: boolean;
  onSwitchRole: () => void;
  onOpenSheet: (s: ActiveSheet) => void;
  onOpenOnboardingSheet: (s: ActiveSheet) => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
}) {
  const kycVerified = onboarding?.kyc?.status === 'verified';
  const kycUploaded = Boolean(
    (onboarding?.kyc?.aadhaarStatus === 'uploaded' || onboarding?.kyc?.aadhaarStatus === 'verified')
    && (onboarding?.kyc?.qualificationStatus === 'uploaded' || onboarding?.kyc?.qualificationStatus === 'verified'),
  );

  return (
    <>
      <GroupSection title="SERVICE AREA">
        <SettingRow
          icon={<LocationPinIcon size={17} color="#2563EB" />}
          iconBg="#DBEAFE"
          title="Location & Radius"
          value={onboarding?.locality ? `${onboarding.locality} · ${onboarding.serviceRadiusKm ?? 5} km radius` : 'Pin your location on map'}
          last
          onPress={() => onOpenOnboardingSheet('location')}
        />
      </GroupSection>

      <GroupSection title="PERSONAL">
        <SettingRow
          icon={<UserRound size={17} color="#0D9488" />}
          title="Basic Info"
          value={`${fullName || 'Add name'} · ${gender ? gender[0].toUpperCase() + gender.slice(1) : 'Set gender'}`}
          onPress={() => onOpenSheet('basic')}
        />
        <SettingRow
          icon={<Pencil size={16} color="#0284C7" />}
          iconBg="#E0F2FE"
          title="Bio & Intro Video"
          value={onboarding?.teachingHighlight || 'Add a short highlight to attract parents'}
          badgeLabel={onboarding?.teachingHighlight ? undefined : 'Add'}
          badgeTone="info"
          last
          onPress={() => onOpenOnboardingSheet('bio')}
        />
      </GroupSection>

      <GroupSection title="TEACHING PROFILE">
        <SettingRow
          icon={<Award size={17} color="#7C3AED" />}
          iconBg="#F3E8FF"
          title="Qualification & Experience"
          value={[onboarding?.qualification, onboarding?.experienceYears].filter(Boolean).join(' · ') || 'Not added yet'}
          onPress={() => onOpenOnboardingSheet('qualification')}
        />
        <SettingRow
          icon={<ClipboardList size={17} color="#0D9488" />}
          title="Subjects, Classes & Boards"
          value={[onboarding?.primarySubject, onboarding?.boards].filter(Boolean).join(' · ') || 'Set what you teach'}
          onPress={() => onOpenOnboardingSheet('subjects')}
        />
        <SettingRow
          icon={<Clock size={17} color="#D97706" />}
          iconBg="#FEF3C7"
          title="Mode & Schedule"
          value={`${formatModeShort(onboarding?.teachingMode)} · ${formatScheduleShort(onboarding?.teachingSchedule)}${onboarding?.availability ? ` · ${onboarding.availability}` : ''}`}
          onPress={() => onOpenOnboardingSheet('schedule')}
        />
        <SettingRow
          icon={<Wallet size={17} color="#059669" />}
          iconBg="#D1FAE5"
          title="Monthly Tuition Fees"
          value={summarizeFees(onboarding)}
          last
          onPress={() => onOpenOnboardingSheet('fees')}
        />
      </GroupSection>

      <GroupSection title="VERIFICATION & PLAN">
        <SettingRow
          icon={<ShieldCheck size={17} color="#0D9488" />}
          title="KYC Documents"
          value={kycVerified ? 'Aadhaar & Qualification verified' : kycUploaded ? 'Submitted · under review' : 'Upload Aadhaar & Qualification'}
          badgeLabel={kycVerified ? 'Verified' : kycUploaded ? 'Review' : 'Pending'}
          badgeTone={kycVerified ? 'ok' : 'warn'}
          onPress={() => onOpenSheet('kyc')}
        />
        <SettingRow
          icon={<Award size={17} color="#0F172A" />}
          iconBg="#F1F5F9"
          title="Plan & Map Visibility"
          value={onboarding?.isLiveOnMap ? 'Live on Parent Map' : 'Activate plan from Dashboard'}
          badgeLabel={onboarding?.isLiveOnMap ? 'Active' : 'Inactive'}
          badgeTone={onboarding?.isLiveOnMap ? 'ok' : 'warn'}
          last
          onPress={() => onOpenSheet('plan')}
        />
      </GroupSection>

      <GroupSection title="ACCOUNT">
        <SettingRow
          icon={switchingRole ? <ActivityIndicator size="small" color="#0D9488" /> : <Users size={16} color="#0D9488" />}
          iconBg="#F0FDFA"
          title={hasStudentRole ? 'Switch to Parent / Student' : 'Join as Parent / Student'}
          value={hasStudentRole ? 'Multi-role · same login' : 'Use same phone & login'}
          badgeLabel={hasStudentRole ? 'Switch' : 'Add'}
          badgeTone={hasStudentRole ? 'ok' : 'info'}
          onPress={onSwitchRole}
        />
        <SettingRow icon={<LogOut size={16} color="#475569" />} iconBg="#F1F5F9" title="Log out" onPress={onLogout} />
        <SettingRow icon={<Trash size={16} color="#DC2626" />} iconBg="#FEF2F2" title="Delete account" danger last onPress={onDeleteAccount} />
      </GroupSection>
    </>
  );
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const q = useMyProfile();
  const update = useUpdateProfile();
  const uploadAvatar = useUploadAvatar();
  const delAvatar = useDeleteAvatar();
  const signOut = useSignOut();
  const authUser = useAuthStore.use.user();
  const setUser = useAuthStore.use.setUser();
  const hasStudentRole = getUserAppRoles(authUser).includes('student');

  const [onboarding, setOnboarding] = React.useState<TeacherOnboardingProfile | null>(null);
  const [activeSheet, setActiveSheet] = React.useState<ActiveSheet>(() => mapParamToSheet(params.tab));
  const [switchingRole, setSwitchingRole] = React.useState(false);

  const loadOnboarding = React.useCallback(() => {
    fetchTeacherOnboarding().then(p => setOnboarding(p)).catch(() => undefined);
  }, [setOnboarding]);

  React.useEffect(() => {
    loadOnboarding();
  }, [loadOnboarding]);

  const profile = q.data;
  const fullName = profile?.name || authUser?.name || onboarding?.name || '';
  const gender = profile?.gender || onboarding?.gender || 'male';
  const avatarUrl = profile?.avatar || null;
  const email = onboarding?.email || profile?.email || authUser?.email || '';
  const phone = onboarding?.mobile || profile?.phone || authUser?.phone || '';
  const { percent, missing } = computeCompletion({ avatarUrl, fullName, email, onboarding });

  const openOnboardingSheet = (sheet: ActiveSheet) => {
    if (!onboarding) {
      showMessage({ message: 'Loading profile details, please wait a second.', type: 'info' });
      loadOnboarding();
      return;
    }
    setActiveSheet(sheet);
  };

  const handleSaveBasic = async (name: string, nextGender: string) => {
    try {
      await update.mutateAsync({ name, gender: nextGender });
      showMessage({ message: 'Basic info updated!', type: 'success' });
      setActiveSheet(null);
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      signOut();
      return;
    }
    Alert.alert('Log out', 'Log out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: signOut },
    ]);
  };

  const handleSwitchRole = async () => {
    if (switchingRole)
      return;
    if (hasStudentRole) {
      setActiveAppMode('student');
      router.replace('/parent');
      return;
    }
    setSwitchingRole(true);
    try {
      const res = await addAppRoleRequest('student');
      if (res.user)
        setUser(res.user);
      setActiveAppMode('student');
      showMessage({ message: 'Quick Student setup — basic info pre-filled!', type: 'success' });
      router.push('/join-role/student');
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSwitchingRole(false);
    }
  };

  return (
    <Screen
      title="My Profile"
      subtitle="Tap any section to edit"
      onBack={() => router.back()}
      bottomInset={insets.bottom + 72}
    >
      <HeroProfileCard
        name={fullName}
        phone={phone}
        gender={gender}
        avatarUrl={avatarUrl}
        isLive={Boolean(onboarding?.isLiveOnMap)}
        uploading={uploadAvatar.isPending}
        percent={percent}
        missing={missing}
        onPickPhoto={() => void pickAndUploadAvatar(uploadAvatar.mutateAsync).catch(err => showMessage({ message: getErrorMessage(err), type: 'danger' }))}
        onRemovePhoto={() => void delAvatar.mutateAsync()}
      />

      <ProfileGroups
        fullName={fullName}
        gender={gender}
        onboarding={onboarding}
        hasStudentRole={hasStudentRole}
        switchingRole={switchingRole}
        onSwitchRole={() => void handleSwitchRole()}
        onOpenSheet={setActiveSheet}
        onOpenOnboardingSheet={openOnboardingSheet}
        onLogout={handleLogout}
        onDeleteAccount={() => router.push('/delete-account')}
      />

      <ProfileModals
        activeSheet={activeSheet}
        profile={onboarding}
        fullName={fullName}
        gender={gender}
        phone={phone}
        email={email}
        savingBasic={update.isPending}
        onClose={() => setActiveSheet(null)}
        onSaveBasic={(n, g) => void handleSaveBasic(n, g)}
        onProfileSaved={setOnboarding}
        onRefreshOnboarding={loadOnboarding}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: '#0F1C34',
    borderRadius: 20,
    padding: 16,
    gap: 14,
    marginBottom: 12,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarWrap: { position: 'relative' },
  avatarImg: {
    width: 70,
    height: 70,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#35D0BA',
    backgroundColor: '#1E293B',
  },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 999,
    backgroundColor: '#0D9488',
    borderWidth: 2,
    borderColor: '#0F1C34',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInfo: { flex: 1, gap: 3 },
  heroName: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroPhone: { fontSize: 12.5, fontWeight: '500', color: '#94A3B8' },
  heroBadges: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  livePillOn: { backgroundColor: 'rgba(53, 208, 186, 0.16)' },
  livePillOff: { backgroundColor: 'rgba(251, 191, 36, 0.18)' },
  liveDot: { width: 6, height: 6, borderRadius: 999 },
  liveDotOn: { backgroundColor: '#35D0BA' },
  liveDotOff: { backgroundColor: '#FBBF24' },
  liveText: { fontSize: 11, fontWeight: '700' },
  liveTextOn: { color: '#5EEAD4' },
  liveTextOff: { color: '#FDE68A' },
  removePhotoText: { fontSize: 11, fontWeight: '700', color: '#FCA5A5' },
  progressWrap: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    padding: 11,
    gap: 6,
  },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressLabel: { fontSize: 12, fontWeight: '700', color: '#E2E8F0' },
  progressPct: { fontSize: 12.5, fontWeight: '800', color: '#35D0BA' },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: '#35D0BA' },
  progressHint: { fontSize: 11, color: '#94A3B8', fontWeight: '500' },
  group: { marginBottom: 14, gap: 6 },
  groupTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.7,
    paddingHorizontal: 4,
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  rowPressed: { backgroundColor: '#F8FAFC' },
  rowIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  rowTitleDanger: { color: '#DC2626' },
  rowValue: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  fullModalSafe: { flex: 1, backgroundColor: '#0F1C34' },
  planBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  planRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  planRowBorder: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  planBoxTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  planBoxText: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  planMetaLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
});
