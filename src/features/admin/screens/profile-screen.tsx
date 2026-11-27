/* eslint-disable max-lines-per-function */
import { useRouter } from 'expo-router';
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
  prettify,
  QueryState,
  Screen,
  SectionTitle,
} from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { getErrorMessage } from '@/lib/api/client';
import { useSignOut } from '../admin-menu';
import { useDeleteAvatar, useMyProfile, useUpdateProfile, useUploadAvatar } from '../misc-api';

const GENDERS = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Other', value: 'other' },
];

/** Safely load ImagePicker without crashing Bridgeless runtime if native binary is rebuilding */
function getImagePicker(): any {
  try {
    return require('expo-image-picker');
  }
  catch (e) {
    console.warn('ImagePicker module not loaded:', e);
    return null;
  }
}

const fallbackAvatarName = () => `avatar-${Date.now()}.jpg`;

/** Own profile: basic details + profile picture upload with Cloudinary. */
export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useMyProfile();
  const update = useUpdateProfile();
  const uploadAvatar = useUploadAvatar();
  const deleteAvatar = useDeleteAvatar();

  const user = useAuthStore.use.user();
  const setUser = useAuthStore.use.setUser();
  const signOut = useSignOut();

  const [name, setName] = React.useState<string | null>(null);
  const [phone, setPhone] = React.useState<string | null>(null);
  const [gender, setGender] = React.useState<string | null>(null);
  const p = q.data;

  React.useEffect(() => {
    void q.refetch();
  }, []);

  const nameV = name ?? p?.name ?? user?.name ?? '';
  const phoneV = phone ?? p?.phone ?? (user as any)?.phone ?? '';
  const genderV = gender ?? p?.gender ?? (user as any)?.gender ?? '';
  const avatarUrl = p?.avatar ?? user?.avatar;

  const isUploading = uploadAvatar.isPending || deleteAvatar.isPending;

  const pickImage = async () => {
    try {
      const picker = getImagePicker();
      if (!picker) {
        Alert.alert(
          'Rebuild Required',
          'expo-image-picker has been installed in the project. Please restart/rebuild the Android dev client to link the camera module.',
        );
        return;
      }

      const permission = await picker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission required',
          'Please allow access to your photos to upload a profile picture.',
        );
        return;
      }

      const result = await picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const formData = new FormData();
        formData.append('purpose', 'avatar');

        const filename = asset.fileName || fallbackAvatarName();
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1].toLowerCase()}` : 'image/jpeg';

        formData.append('file', {
          uri: asset.uri,
          name: filename,
          type,
        } as any);

        uploadAvatar.mutate(formData, {
          onSuccess: (res) => {
            if (user) {
              setUser({ ...user, avatar: res.avatar });
            }
            showMessage({ message: 'Profile photo updated successfully', type: 'success' });
          },
          onError: (err) => {
            showMessage({ message: getErrorMessage(err), type: 'danger' });
          },
        });
      }
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
  };

  const removePhoto = () => {
    const doRemove = () => {
      deleteAvatar.mutate(undefined, {
        onSuccess: () => {
          if (user) {
            setUser({ ...user, avatar: undefined });
          }
          showMessage({ message: 'Profile photo removed', type: 'success' });
        },
        onError: (err) => {
          showMessage({ message: getErrorMessage(err), type: 'danger' });
        },
      });
    };

    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm('Remove profile photo?'))
        doRemove();
      return;
    }

    Alert.alert('Remove Photo', 'Are you sure you want to remove your profile photo?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: doRemove },
    ]);
  };

  const save = () => {
    update.mutate(
      { name: nameV, phone: phoneV, gender: genderV || null },
      {
        onSuccess: (res) => {
          if (user) {
            setUser({ ...user, name: res.name ?? user.name });
          }
          showMessage({ message: 'Profile updated', type: 'success' });
        },
        onError: e => showMessage({ message: getErrorMessage(e), type: 'danger' }),
      },
    );
  };

  const initial = (nameV || p?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <Screen
      title="My Profile"
      subtitle="Your basic details"
      showActions={false}
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        }
        else {
          router.replace(user?.role === 'teacher' ? '/' : '/admin');
        }
      }}
      bottomInset={insets.bottom + 40}
    >
      <QueryState
        isLoading={q.isLoading}
        error={q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => q.refetch()}
      >
        {/* Profile Avatar Header */}
        <View style={styles.avatarSection}>
          <Pressable
            onPress={pickImage}
            style={({ pressed }) => [styles.avatarContainer, pressed && { opacity: 0.85 }]}
            disabled={isUploading}
            accessibilityLabel="Change profile picture"
          >
            {avatarUrl
              ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
                )
              : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarInitial}>{initial}</Text>
                  </View>
                )}

            {/* Camera Overlay Icon */}
            <View style={styles.cameraBadge}>
              {isUploading
                ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  )
                : (
                    <Camera color="#FFFFFF" size={14} />
                  )}
            </View>
          </Pressable>

          {/* Photo Actions */}
          <View style={styles.avatarActions}>
            <Pressable onPress={pickImage} disabled={isUploading} hitSlop={8}>
              <Text style={styles.actionLinkText}>
                {avatarUrl ? 'Change photo' : 'Upload photo'}
              </Text>
            </Pressable>
            {avatarUrl
              ? (
                  <>
                    <Text style={styles.actionDivider}>•</Text>
                    <Pressable onPress={removePhoto} disabled={isUploading} hitSlop={8}>
                      <Text style={[styles.actionLinkText, styles.actionDangerText]}>Remove</Text>
                    </Pressable>
                  </>
                )
              : null}
          </View>

          <Text style={styles.profileName}>{nameV || p?.email}</Text>
          <Text style={styles.profileRole}>{prettify(p?.role)}</Text>
        </View>

        {/* Basic Details Section */}
        <SectionTitle>Basic details</SectionTitle>
        <Card>
          {/* Improved Email Field - Prevents text breaking/wrapping */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>Email address</Text>
            <View style={styles.readonlyInput}>
              <View style={styles.readonlyLeft}>
                <Lock color="#94A3B8" size={15} style={{ marginRight: 6 }} />
                <Text style={styles.readonlyEmail} numberOfLines={1} ellipsizeMode="middle">
                  {p?.email}
                </Text>
              </View>
              <View style={styles.readonlyBadge}>
                <Text style={styles.readonlyBadgeText}>Cannot be changed</Text>
              </View>
            </View>
          </View>

          <Field label="Full name" value={nameV} onChangeText={setName} />
          <Field
            label="Phone"
            value={phoneV}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <Text style={styles.genderLabel}>Gender</Text>
          <Chips options={GENDERS} value={genderV} onChange={setGender} />

          <Button
            label="Save changes"
            onPress={save}
            loading={update.isPending}
            style={{ marginTop: 8 }}
          />
        </Card>

        {p?.teacher
          ? (
              <>
                <SectionTitle>Teaching details</SectionTitle>
                <Card>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Primary subject</Text>
                    <Text style={styles.infoValue}>{p.teacher.primarySubject || '—'}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Locality</Text>
                    <Text style={styles.infoValue}>{p.teacher.locality || '—'}</Text>
                  </View>
                  {p.teacher.classLevels && (Array.isArray(p.teacher.classLevels) ? p.teacher.classLevels.length > 0 : Boolean(p.teacher.classLevels))
                    ? (
                        <View style={styles.infoRow}>
                          <Text style={styles.infoLabel}>Classes</Text>
                          <Text style={styles.infoValue}>
                            {Array.isArray(p.teacher.classLevels)
                              ? p.teacher.classLevels.join(', ')
                              : String(p.teacher.classLevels)}
                          </Text>
                        </View>
                      )
                    : null}
                  <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                    <Text style={styles.infoLabel}>Availability</Text>
                    <Badge
                      label={
                        p.teacher.availabilityStatus
                          ? (p.teacher.availabilityStatus === 'free' ? 'Available' : 'Currently busy')
                          : (p.teacher.availability || 'Available')
                      }
                      tone={p.teacher.availabilityStatus === 'busy' ? 'warn' : 'ok'}
                    />
                  </View>
                </Card>
              </>
            )
          : null}

        <Button
          label="Log out"
          variant="dangerOutline"
          onPress={signOut}
          style={{ marginTop: 14 }}
        />

        {/* Google Play requires account deletion inside the app. Super admins are managed by another super admin. */}
        {user?.role !== 'super_admin'
          ? (
              <Button
                label="Delete account"
                variant="dangerOutline"
                onPress={() => router.push('/delete-account' as any)}
                style={{ marginTop: 10 }}
              />
            )
          : null}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatarSection: {
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarContainer: {
    position: 'relative',
    width: 90,
    height: 90,
    borderRadius: 45,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  avatarImg: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#E2E8F0',
  },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '800',
    fontFamily: 'Inter',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.teal,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    marginBottom: 4,
  },
  actionLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.teal,
    fontFamily: 'Inter',
  },
  actionDivider: {
    color: '#94A3B8',
    fontSize: 12,
  },
  actionDangerText: {
    color: COLORS.danger,
  },
  profileName: {
    marginTop: 6,
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    fontFamily: 'Inter',
  },
  profileRole: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
    fontFamily: 'Inter',
  },
  fieldContainer: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
    fontFamily: 'Inter',
  },
  readonlyInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  readonlyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  readonlyEmail: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '600',
    flex: 1,
    fontFamily: 'Inter',
  },
  readonlyBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  readonlyBadgeText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    fontFamily: 'Inter',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoLabel: {
    fontSize: 13,
    color: COLORS.muted,
    fontFamily: 'Inter',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    fontFamily: 'Inter',
  },
  genderLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
    fontFamily: 'Inter',
  },
});
