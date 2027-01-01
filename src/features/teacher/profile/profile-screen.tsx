import type { TeacherOnboardingProfile } from '../onboarding/api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Camera, Lock } from '@/components/ui/icons';
import {
  Badge,
  Button,
  Card,
  Chips,
  COLORS,
  Field,
  Screen,
} from '@/components/wf';
import { AppModeSwitcherCard } from '@/features/auth/components/app-mode-switcher-card';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { useSignOut } from '@/features/auth/use-sign-out';
import { useDeleteAvatar, useMyProfile, useUpdateProfile, useUploadAvatar } from '@/features/profile/profile-api';
import { KycUploadSection } from '@/features/teacher/home/go-live-plan-card';
import { getErrorMessage } from '@/lib/api/client';
import { fetchTeacherOnboarding } from '../onboarding/api';
import { getDefaultTeacherAvatar } from '../teacher-avatar';
import { LocationDetailsCard, TeachingOverviewCard } from './teacher-teaching-profile';

type ProfileTab = 'basic' | 'teaching' | 'location' | 'kyc';

const TABS: Array<{ key: ProfileTab; label: string }> = [
  { key: 'basic', label: 'Basic' },
  { key: 'teaching', label: 'Teaching' },
  { key: 'location', label: 'Location' },
  { key: 'kyc', label: 'KYC & Plan' },
];

const GENDERS = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Other', value: 'other' },
];

function getImagePicker(): any {
  try {
    return require('expo-image-picker');
  }
  catch {
    return null;
  }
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
    { label: 'Academic', done: Boolean(onboarding?.qualification && onboarding?.primarySubject && onboarding?.classLevels) },
    { label: 'Fees', done: Boolean(Array.isArray(onboarding?.classFeeMatrix) && onboarding.classFeeMatrix.length > 0) },
    { label: 'Location', done: Boolean(onboarding?.locality && onboarding?.latitude != null) },
    {
      label: 'KYC Docs',
      done: Boolean(
        (onboarding?.kyc?.aadhaarStatus === 'uploaded' || onboarding?.kyc?.aadhaarStatus === 'verified')
        && (onboarding?.kyc?.qualificationStatus === 'uploaded' || onboarding?.kyc?.qualificationStatus === 'verified'),
      ),
    },
    { label: 'Plan Active', done: Boolean(onboarding?.isLiveOnMap) },
  ];
  const doneCount = checks.filter(c => c.done).length;
  const percent = Math.round((doneCount / checks.length) * 100);
  const missing = checks.filter(c => !c.done).map(c => c.label);
  return { percent, missing };
}

function CompletionBanner({ percent, missing }: { percent: number; missing: string[] }) {
  return (
    <Card style={styles.progressCard}>
      <View style={styles.progressHead}>
        <Text style={styles.progressTitle}>Profile Completion</Text>
        <Text style={styles.progressPct}>{`${percent}%`}</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${percent}%` }]} />
      </View>
      <Text style={styles.progressHint}>
        {missing.length === 0
          ? 'All sections completed!'
          : `Pending: ${missing.join(', ')}`}
      </Text>
    </Card>
  );
}

function TeacherAvatarHeader({
  name,
  gender,
  avatarUrl,
  isLive,
  uploading,
  onPickPhoto,
  onRemovePhoto,
}: {
  name: string;
  gender?: string | null;
  avatarUrl?: string | null;
  isLive: boolean;
  uploading: boolean;
  onPickPhoto: () => void;
  onRemovePhoto: () => void;
}) {
  return (
    <View style={styles.avatarHeader}>
      <Pressable onPress={onPickPhoto} disabled={uploading} style={styles.avatarWrap}>
        <Image
          source={avatarUrl ? { uri: avatarUrl } : getDefaultTeacherAvatar(gender)}
          style={styles.avatarImg}
          resizeMode="cover"
        />
        <View style={styles.camBadge}>
          {uploading ? <ActivityIndicator size="small" color="#FFF" /> : <Camera size={14} color="#FFF" />}
        </View>
      </Pressable>
      <Text style={styles.displayName}>{name || 'Teacher'}</Text>
      <View style={styles.headerMetaRow}>
        <Badge label={isLive ? 'Live on Map ✓' : 'Plan Pending'} tone={isLive ? 'ok' : 'warn'} />
        {avatarUrl
          ? (
              <Pressable onPress={onRemovePhoto}>
                <Text style={styles.removePhotoText}>Remove photo</Text>
              </Pressable>
            )
          : null}
      </View>
    </View>
  );
}

function KycAndPlanTab({
  onboarding,
  onRefresh,
}: {
  onboarding: TeacherOnboardingProfile | null;
  onRefresh: () => void;
}) {
  const isLive = Boolean(onboarding?.isLiveOnMap);
  return (
    <View style={styles.stack}>
      <Card>
        <View style={styles.planHead}>
          <Text style={styles.sectionHeading}>Subscription &amp; Visibility</Text>
          <Badge label={isLive ? 'Active' : 'Inactive'} tone={isLive ? 'ok' : 'warn'} />
        </View>
        <Text style={styles.planSub}>
          {isLive
            ? `Your profile is live on the Parent Map (${onboarding?.planType === '1_year' ? '6 Months Plan' : '3 Months Plan'}).`
            : 'Activate your 3-month (₹299) or 6-month (₹499) plan from Dashboard to go live on the Parent Map.'}
        </Text>
        <View style={styles.saasRow}>
          <Text style={styles.saasLabel}>Teaching Mode</Text>
          <Badge
            label={onboarding?.saasOptIn ? `In-App SaaS (+₹${onboarding.saasAddonFee ?? 200})` : 'Lead-Only'}
            tone={onboarding?.saasOptIn ? 'ok' : 'info'}
          />
        </View>
      </Card>

      <Card>
        <KycUploadSection kyc={onboarding?.kyc} onUploaded={onRefresh} />
      </Card>
    </View>
  );
}

function BasicDetailsTab({
  phone,
  email,
  fullName,
  gender,
  saving,
  onChangeName,
  onChangeGender,
  onSave,
  onLogout,
  onDeleteAccount,
}: {
  phone: string;
  email: string;
  fullName: string;
  gender: string;
  saving: boolean;
  onChangeName: (v: string) => void;
  onChangeGender: (v: string) => void;
  onSave: () => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
}) {
  return (
    <View style={styles.stack}>
      <Card>
        <Text style={styles.sectionHeading}>Basic Details</Text>
        <View style={styles.phoneLocked}>
          <Lock size={14} color="#0D9488" />
          <Text style={styles.phoneLockedText}>{phone || 'Not linked'}</Text>
          <Badge label="Verified" tone="ok" />
        </View>
        {email && !email.includes('@phone.')
          ? (
              <View style={styles.emailRow}>
                <Text style={styles.emailLabel}>Email</Text>
                <Text style={styles.emailVal}>{email}</Text>
              </View>
            )
          : null}
        <Field label="Full Name" value={fullName} onChangeText={onChangeName} placeholder="Your full name" />
        <Text style={styles.genderLabel}>Gender</Text>
        <Chips options={GENDERS} value={gender} onChange={onChangeGender} />
        <Button label={saving ? 'Saving...' : 'Save Changes'} onPress={onSave} disabled={saving} style={{ marginTop: 12 }} />
      </Card>

      <Button label="Log out" variant="outline" onPress={onLogout} />
      <Button label="Delete account" variant="outline" onPress={onDeleteAccount} />
    </View>
  );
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
  const res = await picker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.75 });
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

function ProfileTabBar({ activeTab, onSelect }: { activeTab: ProfileTab; onSelect: (t: ProfileTab) => void }) {
  return (
    <View style={styles.tabRow}>
      {TABS.map((t) => {
        const active = activeTab === t.key;
        return (
          <Pressable key={t.key} style={[styles.tabPill, active && styles.tabPillActive]} onPress={() => onSelect(t.key)}>
            <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function parseProfileTab(raw?: string): ProfileTab | null {
  return raw === 'kyc' || raw === 'teaching' || raw === 'location' || raw === 'basic' ? raw : null;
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

  const [activeTab, setActiveTab] = React.useState<ProfileTab>(() => parseProfileTab(params.tab) ?? 'basic');

  React.useEffect(() => {
    setActiveTab(prev => parseProfileTab(params.tab) ?? prev);
  }, [params.tab]);
  const [onboarding, setOnboarding] = React.useState<TeacherOnboardingProfile | null>(null);
  const [fullName, setFullName] = React.useState('');
  const [gender, setGender] = React.useState('male');

  const loadOnboarding = React.useCallback(() => {
    fetchTeacherOnboarding().then(p => setOnboarding(p)).catch(() => undefined);
  }, [setOnboarding]);

  React.useEffect(() => {
    loadOnboarding();
  }, [loadOnboarding]);

  React.useEffect(() => {
    if (!q.data)
      return;
    setFullName(q.data.name || authUser?.name || '');
    setGender(q.data.gender || 'male');
  }, [q.data, authUser?.name]);

  const pickPhoto = async () => {
    try {
      await pickAndUploadAvatar(uploadAvatar.mutateAsync);
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  const handleSave = async () => {
    try {
      await update.mutateAsync({ name: fullName.trim(), gender });
      showMessage({ message: 'Profile saved!', type: 'success' });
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

  const profile = q.data;
  const avatarUrl = profile?.avatar || null;
  const email = onboarding?.email || profile?.email || authUser?.email || '';
  const phone = onboarding?.mobile || profile?.phone || authUser?.phone || '';
  const { percent, missing } = computeCompletion({ avatarUrl, fullName, email, onboarding });

  return (
    <Screen title="My Profile" subtitle="Manage your details, teaching & KYC" onBack={() => router.back()} bottomInset={insets.bottom + 72}>
      <TeacherAvatarHeader
        name={fullName || onboarding?.name || 'Teacher'}
        gender={gender || onboarding?.gender || null}
        avatarUrl={avatarUrl}
        isLive={Boolean(onboarding?.isLiveOnMap)}
        uploading={uploadAvatar.isPending}
        onPickPhoto={() => void pickPhoto()}
        onRemovePhoto={() => void delAvatar.mutateAsync()}
      />

      <CompletionBanner percent={percent} missing={missing} />

      <View style={{ marginBottom: 12 }}>
        <AppModeSwitcherCard currentMode="teacher" />
      </View>

      <ProfileTabBar activeTab={activeTab} onSelect={setActiveTab} />

      {activeTab === 'basic'
        ? (
            <BasicDetailsTab
              phone={phone}
              email={email}
              fullName={fullName}
              gender={gender}
              saving={update.isPending}
              onChangeName={setFullName}
              onChangeGender={setGender}
              onSave={() => void handleSave()}
              onLogout={handleLogout}
              onDeleteAccount={() => router.push('/delete-account')}
            />
          )
        : null}

      {activeTab === 'teaching' && onboarding ? <TeachingOverviewCard profile={onboarding} onProfileUpdated={setOnboarding} /> : null}
      {activeTab === 'location' && onboarding ? <LocationDetailsCard profile={onboarding} onProfileUpdated={setOnboarding} /> : null}
      {activeTab === 'kyc' ? <KycAndPlanTab onboarding={onboarding} onRefresh={loadOnboarding} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  avatarHeader: { alignItems: 'center', gap: 6, marginBottom: 12 },
  avatarWrap: { position: 'relative' },
  avatarImg: { width: 82, height: 82, borderRadius: 999, backgroundColor: '#E2E8F0' },
  avatarFallback: { width: 82, height: 82, borderRadius: 999, backgroundColor: COLORS.navy, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  camBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: '#0D9488',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  displayName: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  removePhotoText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  progressCard: { marginBottom: 12, gap: 8 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  progressPct: { fontSize: 14, fontWeight: '800', color: '#0D9488' },
  progressTrack: { height: 8, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: '#0D9488' },
  progressHint: { fontSize: 11.5, color: '#64748B', fontWeight: '600' },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  tabPillActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  sectionHeading: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  phoneLocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  phoneLockedText: { flex: 1, fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  emailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', marginBottom: 8 },
  emailLabel: { fontSize: 12.5, color: '#64748B' },
  emailVal: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  genderLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 4 },
  planHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  planSub: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  saasRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  saasLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
});
