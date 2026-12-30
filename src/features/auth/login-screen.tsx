import type { LoginFormProps } from './components/login-form';
import type { LookingForChoice, PhoneRoleChoice } from './components/phone-otp-form';
import type { AuthUser } from '@/lib/auth/utils';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { getErrorMessage } from '@/lib/api/client';
import { getActiveAppMode, getUserAppRoles, resolveAppHomeRoute, setActiveAppMode } from './active-app-mode';
import {
  addAppRoleRequest,
  checkPhoneStatusRequest,
  googleAuthRequest,
  loginRequest,
  loginWithMpinRequest,
  sendPhoneOtpRequest,
  setMpinRequest,
  verifyPhoneOtpRequest,
} from './api';
import { LoginForm } from './components/login-form';
import { PhoneOtpForm } from './components/phone-otp-form';
import { useAuthStore } from './use-auth-store';

function hasAnyAppRole(user?: AuthUser | null) {
  return getUserAppRoles(user).length > 0;
}

function useGoogleAuthHandler(
  completeSignIn: (token: string, user: AuthUser, rememberMe?: boolean) => boolean,
) {
  return async (input: {
    idToken?: string;
    signupToken?: string;
    role?: PhoneRoleChoice;
    lookingFor?: LookingForChoice;
    fullName?: string;
  }) => {
    try {
      const res = await googleAuthRequest(input);
      if (res.needsRole) {
        return { needsRole: true, signupToken: res.signupToken };
      }
      if (!res.token || !res.user) {
        throw new Error('Google sign-in response was incomplete.');
      }
      const userWithIntent = input.lookingFor ? { ...res.user, lookingFor: input.lookingFor } : res.user;
      completeSignIn(res.token, userWithIntent, true);
      return { needsRole: false };
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
      throw error;
    }
  };
}

function usePhoneAuthHandlers(
  completeSignIn: (token: string, user: AuthUser, rememberMe?: boolean) => boolean,
) {
  const [pendingSession, setPendingSession] = React.useState<{ token: string; user: AuthUser } | null>(null);
  const onGoogleAuth = useGoogleAuthHandler(completeSignIn);

  const onCheckPhone = async (phone: string) => {
    try {
      return await checkPhoneStatusRequest(phone);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
      throw error;
    }
  };

  const onLoginMpin = async (phone: string, mpin: string) => {
    try {
      const res = await loginWithMpinRequest(phone, mpin);
      completeSignIn(res.token, res.user, true);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
      throw error;
    }
  };

  const onSendOtp = async (phone: string) => {
    try {
      const res = await sendPhoneOtpRequest(phone);
      showMessage({ message: res.message, type: 'success' });
      return res;
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
      throw error;
    }
  };

  const onVerifyOtp = async (input: {
    phone: string;
    otp?: string;
    signupToken?: string;
    role?: PhoneRoleChoice;
    lookingFor?: LookingForChoice;
    fullName?: string;
    forceSetMpin?: boolean;
  }) => {
    try {
      const res = await verifyPhoneOtpRequest(input);
      if (res.needsRole) {
        return { needsRole: true, signupToken: res.signupToken };
      }
      if (!res.token || !res.user) {
        throw new Error('Authentication response was incomplete.');
      }
      const userWithIntent = input.lookingFor ? { ...res.user, lookingFor: input.lookingFor } : res.user;
      if (!hasAnyAppRole(res.user)) {
        completeSignIn(res.token, userWithIntent, true);
        return { needsRole: false };
      }
      if (input.forceSetMpin || !res.user.hasMpin) {
        setPendingSession({ token: res.token, user: userWithIntent });
        return { needsRole: false, needsMpin: true };
      }
      completeSignIn(res.token, userWithIntent, true);
      return { needsRole: false };
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
      throw error;
    }
  };

  const onSetMpin = async (mpin: string) => {
    if (!pendingSession)
      return;
    try {
      await setMpinRequest(mpin, pendingSession.token);
      showMessage({ message: '4-digit MPIN saved!', type: 'success' });
      completeSignIn(pendingSession.token, { ...pendingSession.user, hasMpin: true }, true);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
      throw error;
    }
  };

  return { onCheckPhone, onLoginMpin, onSendOtp, onVerifyOtp, onSetMpin, onGoogleAuth };
}

function AppRoleSetupPicker({
  user,
  busyRole,
  onPick,
  onCancel,
}: {
  user: AuthUser;
  busyRole: 'teacher' | 'student' | null;
  onPick: (role: 'teacher' | 'student') => void;
  onCancel: () => void;
}) {
  return (
    <View style={styles.pickerWrap}>
      <Text style={styles.pickerBadge}>Multi-Role Account</Text>
      <Text style={styles.pickerTitle}>Continue on Wellfind App</Text>
      <Text style={styles.pickerSub}>
        {user.phone || user.email}
        {' '}
        is already registered. Choose how you want to use this app — your existing login & password stay the same.
      </Text>

      <Pressable
        style={styles.pickerCard}
        disabled={Boolean(busyRole)}
        onPress={() => onPick('teacher')}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.pickerCardTitle}>Join as a Teacher</Text>
          <Text style={styles.pickerCardSub}>Teach nearby students & manage classes</Text>
        </View>
        {busyRole === 'teacher' ? <ActivityIndicator size="small" color="#35D0BA" /> : <Text style={styles.pickerArrow}>→</Text>}
      </Pressable>

      <Pressable
        style={styles.pickerCard}
        disabled={Boolean(busyRole)}
        onPress={() => onPick('student')}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.pickerCardTitle}>Join as Parent / Student</Text>
          <Text style={styles.pickerCardSub}>Find verified home tutors near your location</Text>
        </View>
        {busyRole === 'student' ? <ActivityIndicator size="small" color="#35D0BA" /> : <Text style={styles.pickerArrow}>→</Text>}
      </Pressable>

      <Pressable style={styles.cancelBtn} onPress={onCancel} disabled={Boolean(busyRole)}>
        <Text style={styles.cancelText}>Use a different account</Text>
      </Pressable>
    </View>
  );
}

export function LoginScreen() {
  const router = useRouter();
  const signIn = useAuthStore.use.signIn();
  const [mode, setMode] = React.useState<'phone' | 'email'>('phone');
  const [roleSetup, setRoleSetup] = React.useState<{ token: string; user: AuthUser; rememberMe: boolean } | null>(null);
  const [busyRole, setBusyRole] = React.useState<'teacher' | 'student' | null>(null);

  const finalizeAppSignIn = (token: string, user: AuthUser, rememberMe = true) => {
    const appRoles = getUserAppRoles(user);
    const last = getActiveAppMode();
    const chosen = last && appRoles.includes(last) ? last : appRoles[0];
    if (chosen)
      setActiveAppMode(chosen);
    signIn({ access: token }, user, rememberMe);
    router.replace(resolveAppHomeRoute(user));
    return true;
  };

  const completeSignIn = (token: string, user: AuthUser, rememberMe = true) => {
    if (!hasAnyAppRole(user)) {
      setRoleSetup({ token, user, rememberMe });
      return true;
    }
    return finalizeAppSignIn(token, user, rememberMe);
  };

  const handlePickAppRole = async (role: 'teacher' | 'student') => {
    if (!roleSetup || busyRole)
      return;
    setBusyRole(role);
    try {
      const res = await addAppRoleRequest(role, roleSetup.token);
      setActiveAppMode(role);
      const nextUser = res.user || { ...roleSetup.user, roles: [...(roleSetup.user.roles || []), role] };
      signIn({ access: roleSetup.token }, nextUser, roleSetup.rememberMe);
      setRoleSetup(null);
      router.replace(role === 'student' ? '/join-role/student' : '/join-role/teacher');
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setBusyRole(null);
    }
  };

  const onEmailSubmit: LoginFormProps['onSubmit'] = async (data) => {
    const rememberMe = data.rememberMe ?? true;
    try {
      const res = await loginRequest(data.email, data.password, rememberMe);
      completeSignIn(res.token, res.user, rememberMe);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
  };

  const phoneHandlers = usePhoneAuthHandlers(completeSignIn);

  if (roleSetup) {
    return (
      <>
        <StatusBar style="light" backgroundColor="#101D36" />
        <AppRoleSetupPicker
          user={roleSetup.user}
          busyRole={busyRole}
          onPick={r => void handlePickAppRole(r)}
          onCancel={() => setRoleSetup(null)}
        />
      </>
    );
  }

  return (
    <>
      <StatusBar style="light" backgroundColor="#101D36" />
      {mode === 'phone'
        ? (
            <PhoneOtpForm
              {...phoneHandlers}
              onSwitchToEmailLogin={() => setMode('email')}
            />
          )
        : (
            <View style={styles.emailWrap}>
              <LoginForm
                onSubmit={onEmailSubmit}
                onForgotPassword={() => router.push('/forgot-password')}
              />
              <Pressable style={styles.backToPhoneBtn} onPress={() => setMode('phone')}>
                <Text style={styles.backToPhoneText}>Sign in with Phone & OTP instead</Text>
              </Pressable>
            </View>
          )}
    </>
  );
}

const styles = StyleSheet.create({
  emailWrap: { flex: 1, backgroundColor: '#101D36' },
  backToPhoneBtn: { paddingVertical: 14, alignItems: 'center', backgroundColor: '#0F1C33' },
  backToPhoneText: { color: '#35D0BA', fontSize: 13, fontWeight: '600' },
  pickerWrap: {
    flex: 1,
    backgroundColor: '#101D36',
    paddingHorizontal: 22,
    justifyContent: 'center',
    gap: 14,
  },
  pickerBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(53, 208, 186, 0.16)',
    color: '#35D0BA',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  pickerTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  pickerSub: { color: '#94A3B8', fontSize: 13.5, lineHeight: 20, marginBottom: 4 },
  pickerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#162848',
    borderWidth: 1,
    borderColor: '#253D68',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  pickerCardTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '800' },
  pickerCardSub: { color: '#94A3B8', fontSize: 12.5 },
  pickerArrow: { color: '#35D0BA', fontSize: 20, fontWeight: '800' },
  cancelBtn: { paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  cancelText: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },
});
