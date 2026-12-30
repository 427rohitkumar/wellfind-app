import type { LoginFormProps } from './components/login-form';
import type { LookingForChoice, PhoneRoleChoice } from './components/phone-otp-form';
import type { AuthUser } from '@/lib/auth/utils';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { getErrorMessage } from '@/lib/api/client';
import { isAdminRole, isParentStudentRole } from '@/lib/auth/utils';
import {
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

function isAllowedAppRole(role?: string | null) {
  return role === 'teacher' || role === 'student';
}

function homeRouteForRole(role?: string | null) {
  if (isParentStudentRole(role))
    return '/parent';
  return '/';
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
      if (!isAllowedAppRole(res.user.role)) {
        showMessage({
          message: isAdminRole(res.user.role)
            ? 'Admin login is only available on the Web CRM.'
            : 'This account does not have access to this app.',
          type: 'danger',
        });
        return { needsRole: false };
      }
      const userWithIntent = input.lookingFor ? { ...res.user, lookingFor: input.lookingFor } : res.user;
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

export function LoginScreen() {
  const router = useRouter();
  const signIn = useAuthStore.use.signIn();
  const [mode, setMode] = React.useState<'phone' | 'email'>('phone');

  const completeSignIn = (token: string, user: AuthUser, rememberMe = true) => {
    if (!isAllowedAppRole(user.role)) {
      showMessage({
        message: isAdminRole(user.role)
          ? 'Admin login is only available on the Web CRM.'
          : 'This account does not have access to this app.',
        type: 'danger',
      });
      return false;
    }
    signIn({ access: token }, user, rememberMe);
    router.replace(homeRouteForRole(user.role));
    return true;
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
});
