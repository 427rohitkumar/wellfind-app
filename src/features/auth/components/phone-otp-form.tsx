/* eslint-disable max-lines-per-function */
/* eslint-disable perfectionist/sort-imports */
import { Image } from 'expo-image';
import * as React from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Svg, { Path } from 'react-native-svg';

import Env from '@/../env';
import { ArrowLeft, ArrowRight, CheckCircle, Smartphone } from '@/components/ui/icons';
import { LoginInput } from './login-input';

function isValidIdentifier(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  }
  return trimmed.replace(/\D/g, '').length >= 10;
}

function GoogleLogoIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3z" fill="#4285F4" />
      <Path d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.3H3v2.6C4.7 19.8 8.1 22 12 22z" fill="#34A853" />
      <Path d="M6.3 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H3C2.3 9 2 10.4 2 12s.3 3 1 4.4l3.3-2.6z" fill="#FBBC05" />
      <Path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3 7.6l3.3 2.6c.8-2.5 3-4.3 5.7-4.3z" fill="#EA4335" />
    </Svg>
  );
}

const BOTTOM_WAVE = require('../../../../assets/wave-graphics.png');
const HERO_ILLUSTRATION = require('../../../../assets/Login-Page-image.png');
const PARENT_PORTRAIT = require('../../../../assets/Mother-and-Son School-Portrait.png');
const TEACHER_PORTRAIT = require('../../../../assets/Teacher-Guiding-Student-at-Whiteboard.png');
const PARENTS_WITH_CHILD = require('../../../../assets/parents-with-child.png');
const STUDENT_WITH_BOOK = require('../../../../assets/student-with-book.png');

export type PhoneRoleChoice = 'teacher' | 'student';
export type LookingForChoice = 'child' | 'self';

export type PhoneOtpFormProps = {
  onCheckPhone: (phone: string) => Promise<{ phone: string; exists: boolean; hasMpin: boolean }>;
  onLoginMpin: (phone: string, mpin: string) => Promise<void>;
  onSendOtp: (phone: string) => Promise<{ phone: string; isNewUser: boolean; mode: 'static' | '2factor' | 'smtp' }>;
  onVerifyOtp: (input: {
    phone: string;
    otp?: string;
    signupToken?: string;
    role?: PhoneRoleChoice;
    lookingFor?: LookingForChoice;
    fullName?: string;
    forceSetMpin?: boolean;
  }) => Promise<{ needsRole: boolean; needsMpin?: boolean; signupToken?: string }>;
  onSetMpin: (mpin: string) => Promise<void>;
  onGoogleAuth: (input: {
    idToken?: string;
    signupToken?: string;
    role?: PhoneRoleChoice;
    lookingFor?: LookingForChoice;
    fullName?: string;
  }) => Promise<{ needsRole: boolean; signupToken?: string }>;
  onSwitchToEmailLogin?: () => void;
};

export function PhoneOtpForm({
  onCheckPhone,
  onLoginMpin,
  onSendOtp,
  onVerifyOtp,
  onSetMpin,
  onGoogleAuth,
}: PhoneOtpFormProps) {
  const [step, setStep] = React.useState<'phone' | 'mpin' | 'otp' | 'role' | 'intent' | 'set-mpin'>('phone');
  const [authSource, setAuthSource] = React.useState<'otp' | 'google'>('otp');
  const [phone, setPhone] = React.useState('');
  const [normalizedPhone, setNormalizedPhone] = React.useState('');
  const [otp, setOtp] = React.useState('');
  const [mpin, setMpin] = React.useState('');
  const [confirmMpin, setConfirmMpin] = React.useState('');
  const [mpinConfirmStep, setMpinConfirmStep] = React.useState(false);
  const [forgotMpin, setForgotMpin] = React.useState(false);
  const [signupToken, setSignupToken] = React.useState<string | undefined>();
  const [selectedRole, setSelectedRole] = React.useState<PhoneRoleChoice>('student');
  const [lookingFor, setLookingFor] = React.useState<LookingForChoice>('child');
  const [otpMode, setOtpMode] = React.useState<'static' | '2factor' | 'smtp'>('static');
  const [loading, setLoading] = React.useState(false);
  const [keyboardOpen, setKeyboardOpen] = React.useState(false);
  const otpInputRef = React.useRef<TextInput>(null);
  const mpinInputRef = React.useRef<TextInput>(null);
  const confirmMpinInputRef = React.useRef<TextInput>(null);
  const autoSubmittedOtpRef = React.useRef<string | null>(null);
  const autoSubmittedMpinRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleContinuePhone = async () => {
    const trimmed = phone.trim();
    if (!isValidIdentifier(trimmed))
      return;
    setAuthSource('otp');
    setLoading(true);
    try {
      const check = await onCheckPhone(trimmed);
      setNormalizedPhone(check.phone);
      if (check.exists && check.hasMpin) {
        setMpin('');
        setForgotMpin(false);
        autoSubmittedMpinRef.current = null;
        setStep('mpin');
        return;
      }
      const res = await onSendOtp(trimmed);
      setNormalizedPhone(res.phone);
      setOtpMode(res.mode);
      setOtp('');
      setForgotMpin(check.exists && !check.hasMpin);
      autoSubmittedOtpRef.current = null;
      setStep('otp');
    }
    catch {
      // Error toast already shown by caller
    }
    finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading)
      return;
    if (!Env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) {
      showMessage({
        message: 'Google Sign-In is not configured yet (missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID).',
        type: 'warning',
      });
      return;
    }
    setLoading(true);
    try {
      const { GoogleSignin } = require('@react-native-google-signin/google-signin') as {
        GoogleSignin: {
          configure: (opts: { webClientId?: string }) => void;
          hasPlayServices: (opts?: { showPlayServicesUpdateDialog?: boolean }) => Promise<boolean>;
          signOut: () => Promise<null>;
          signIn: () => Promise<{ data?: { idToken?: string | null } }>;
        };
      };
      GoogleSignin.configure({ webClientId: Env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      await GoogleSignin.signOut().catch(() => undefined);
      const signInRes = await GoogleSignin.signIn();
      const idToken = signInRes.data?.idToken;
      if (!idToken) {
        showMessage({ message: 'Could not get Google ID token.', type: 'danger' });
        return;
      }
      const res = await onGoogleAuth({ idToken });
      if (res.needsRole) {
        setAuthSource('google');
        setSignupToken(res.signupToken);
        setStep('role');
      }
    }
    catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (errMsg.includes('RNGoogleSignin') || errMsg.includes('TurboModuleRegistry')) {
        showMessage({ message: 'Rebuild Android app (pnpm android) to enable native Google Sign-In.', type: 'warning' });
        return;
      }
      if ((err as { code?: string })?.code === 'SIGN_IN_CANCELLED' || (err as { code?: string })?.code === '12501')
        return;
      showMessage({ message: errMsg, type: 'danger' });
    }
    finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (fromForgotMpin = false) => {
    const trimmed = phone.trim();
    if (!isValidIdentifier(trimmed))
      return;
    setLoading(true);
    try {
      const res = await onSendOtp(trimmed);
      setNormalizedPhone(res.phone);
      setOtpMode(res.mode);
      setOtp('');
      setForgotMpin(fromForgotMpin);
      autoSubmittedOtpRef.current = null;
      setStep('otp');
    }
    catch {
      // Error toast already shown by caller
    }
    finally {
      setLoading(false);
    }
  };

  const handleLoginMpin = React.useCallback(async (pinOverride?: string) => {
    const pin = (pinOverride ?? mpin).trim();
    if (pin.length !== 4 || loading)
      return;
    setLoading(true);
    try {
      await onLoginMpin(normalizedPhone || phone.trim(), pin);
    }
    catch {
      // Error toast already shown by caller
    }
    finally {
      setLoading(false);
    }
  }, [mpin, loading, onLoginMpin, normalizedPhone, phone]);

  const handleSaveNewMpin = React.useCallback(async (pinOverride?: string) => {
    const pin = (pinOverride ?? mpin).trim();
    if (pin.length !== 4 || loading)
      return;
    setLoading(true);
    try {
      await onSetMpin(pin);
    }
    catch {
      // Error toast already shown by caller
    }
    finally {
      setLoading(false);
    }
  }, [mpin, loading, onSetMpin]);

  const handleMpinChange = (raw: string, mode: 'login' | 'set') => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setMpin(digits);
    if (digits.length < 4) {
      autoSubmittedMpinRef.current = null;
      return;
    }
    if (mode === 'set') {
      setConfirmMpin('');
      setMpinConfirmStep(true);
      autoSubmittedMpinRef.current = null;
      setTimeout(() => confirmMpinInputRef.current?.focus(), 50);
      return;
    }
    if (digits.length === 4 && autoSubmittedMpinRef.current !== digits) {
      autoSubmittedMpinRef.current = digits;
      void handleLoginMpin(digits);
    }
  };

  const handleConfirmMpinChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setConfirmMpin(digits);
    if (digits.length < 4) {
      autoSubmittedMpinRef.current = null;
      return;
    }
    if (digits.length === 4 && mpin.length === 4 && digits === mpin && autoSubmittedMpinRef.current !== digits) {
      autoSubmittedMpinRef.current = digits;
      void handleSaveNewMpin(digits);
    }
  };

  const handleVerifyOtp = React.useCallback(async (codeOverride?: string) => {
    const code = (codeOverride ?? otp).trim();
    if (code.length !== 4 || loading)
      return;
    setLoading(true);
    try {
      const res = await onVerifyOtp({
        phone: normalizedPhone || phone.trim(),
        otp: code,
        forceSetMpin: forgotMpin,
      });
      if (res.needsRole) {
        setSignupToken(res.signupToken);
        setStep('role');
      }
      else if (res.needsMpin) {
        setMpin('');
        setConfirmMpin('');
        setMpinConfirmStep(false);
        autoSubmittedMpinRef.current = null;
        setStep('set-mpin');
      }
    }
    catch {
      // Error toast already shown by caller
    }
    finally {
      setLoading(false);
    }
  }, [otp, loading, onVerifyOtp, normalizedPhone, phone, forgotMpin]);

  const handleOtpChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    setOtp(digits);
    if (digits.length < 4) {
      autoSubmittedOtpRef.current = null;
      return;
    }
    if (digits.length === 4 && autoSubmittedOtpRef.current !== digits) {
      autoSubmittedOtpRef.current = digits;
      void handleVerifyOtp(digits);
    }
  };

  const handleCompleteSignup = async (overrideIntent?: LookingForChoice) => {
    if (step === 'role' && selectedRole === 'student') {
      setStep('intent');
      return;
    }
    setLoading(true);
    try {
      if (authSource === 'google') {
        await onGoogleAuth({
          signupToken,
          role: selectedRole,
          lookingFor: selectedRole === 'student' ? (overrideIntent || lookingFor) : undefined,
        });
        return;
      }
      const res = await onVerifyOtp({
        phone: normalizedPhone || phone.trim(),
        signupToken,
        role: selectedRole,
        lookingFor: selectedRole === 'student' ? (overrideIntent || lookingFor) : undefined,
      });
      if (res.needsMpin) {
        setMpin('');
        setConfirmMpin('');
        setMpinConfirmStep(false);
        autoSubmittedMpinRef.current = null;
        setStep('set-mpin');
      }
    }
    catch {
      // Error toast already shown by caller
    }
    finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screenContainer}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            keyboardOpen && styles.scrollContentKeyboard,
          ]}
          showsVerticalScrollIndicator={false}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.centerContainer}>
            {step !== 'role' && (
              <View style={[styles.heroContainer, keyboardOpen && styles.heroContainerCompact]}>
                <Image
                  source={HERO_ILLUSTRATION}
                  style={styles.heroImage}
                  contentFit="contain"
                  priority="high"
                />
              </View>
            )}

            <View style={styles.formContent}>
              {step === 'role' || step === 'intent'
                ? (
                    <Text style={styles.whoTitle}>
                      {step === 'role' ? 'Who are you?' : 'Who are you finding a home tutor for?'}
                    </Text>
                  )
                : (
                    <Text style={styles.tagline}>
                      {step === 'phone' && 'Sign in with your phone number, email,\nor Google account.'}
                      {step === 'mpin' && `Enter your 4-digit MPIN for ${normalizedPhone || phone}`}
                      {step === 'otp' && `Enter the 4-digit OTP sent to ${normalizedPhone || phone}.${otpMode === 'static' ? ' (Use\u00A01234)' : ''}`}
                      {step === 'set-mpin' && (
                        mpinConfirmStep
                          ? 'Re-enter your 4-digit MPIN to confirm.'
                          : 'Set a 4-digit MPIN for instant login next time — no OTP wait!'
                      )}
                    </Text>
                  )}

              {step === 'phone' && (
                <>
                  <LoginInput
                    placeholder="Phone Number or Email ID"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    maxLength={80}
                    editable={!loading}
                    icon={<Smartphone size={20} color="#8E9EB8" />}
                  />
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (loading || !isValidIdentifier(phone)) && styles.buttonDisabled,
                      pressed && styles.buttonPressed,
                    ]}
                    disabled={loading || !isValidIdentifier(phone)}
                    onPress={handleContinuePhone}
                  >
                    {loading
                      ? <ActivityIndicator size="small" color="#0A182E" />
                      : (
                          <View style={styles.buttonInner}>
                            <Text style={[styles.buttonText, (loading || !isValidIdentifier(phone)) && styles.buttonTextDisabled]}>Continue</Text>
                            <ArrowRight color={(loading || !isValidIdentifier(phone)) ? '#CBD5E1' : '#0A182E'} width={10} height={16} />
                          </View>
                        )}
                  </Pressable>
                  <View style={styles.orDividerRow}>
                    <View style={styles.orDividerLine} />
                    <Text style={styles.orDividerText}>OR</Text>
                    <View style={styles.orDividerLine} />
                  </View>
                  <Pressable
                    style={({ pressed }) => [
                      styles.googleButton,
                      loading && styles.buttonDisabled,
                      pressed && styles.buttonPressed,
                    ]}
                    disabled={loading}
                    onPress={() => void handleGoogleSignIn()}
                  >
                    <GoogleLogoIcon />
                    <Text style={styles.googleButtonText}>Continue with Google</Text>
                  </Pressable>
                </>
              )}

              {(step === 'mpin' || step === 'set-mpin') && (() => {
                const isConfirm = step === 'set-mpin' && mpinConfirmStep;
                const activePin = isConfirm ? confirmMpin : mpin;
                const activeRef = isConfirm ? confirmMpinInputRef : mpinInputRef;
                const mismatch = isConfirm && confirmMpin.length === 4 && confirmMpin !== mpin;
                const canSubmit = step === 'mpin'
                  ? mpin.length === 4
                  : isConfirm && confirmMpin.length === 4 && confirmMpin === mpin;

                return (
                  <>
                    <Pressable
                      style={styles.otpBoxesRow}
                      onPress={() => activeRef.current?.focus()}
                    >
                      {[0, 1, 2, 3].map((idx) => {
                        const char = activePin[idx] || '';
                        const isCurrent = activePin.length === idx || (activePin.length === 4 && idx === 3);
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.otpBox,
                              Boolean(char) && styles.otpBoxFilled,
                              isCurrent && styles.otpBoxActive,
                            ]}
                          >
                            <Text style={styles.otpBoxText}>{char ? '●' : ''}</Text>
                          </View>
                        );
                      })}
                      <TextInput
                        ref={activeRef}
                        key={isConfirm ? 'confirm-mpin' : 'enter-mpin'}
                        value={activePin}
                        onChangeText={(val) => {
                          if (isConfirm)
                            handleConfirmMpinChange(val);
                          else
                            handleMpinChange(val, step === 'mpin' ? 'login' : 'set');
                        }}
                        keyboardType="number-pad"
                        maxLength={4}
                        autoFocus
                        editable={!loading}
                        caretHidden
                        style={styles.otpHiddenInput}
                      />
                    </Pressable>
                    {mismatch && (
                      <Text style={styles.mpinErrorText}>MPIN does not match. Tap back to re-enter.</Text>
                    )}
                    {isConfirm
                      ? (
                          <View style={styles.intentNavRow}>
                            <Pressable
                              style={styles.backIconBtn}
                              disabled={loading}
                              hitSlop={8}
                              onPress={() => {
                                setMpin('');
                                setConfirmMpin('');
                                setMpinConfirmStep(false);
                                autoSubmittedMpinRef.current = null;
                                setTimeout(() => mpinInputRef.current?.focus(), 50);
                              }}
                            >
                              <ArrowLeft width={20} height={20} color="#CBD5E1" />
                            </Pressable>
                            <Pressable
                              style={({ pressed }) => [
                                styles.intentNextBtn,
                                (loading || !canSubmit) && styles.buttonDisabled,
                                pressed && styles.buttonPressed,
                              ]}
                              disabled={loading || !canSubmit}
                              onPress={() => void handleSaveNewMpin()}
                            >
                              {loading
                                ? <ActivityIndicator size="small" color="#0A182E" />
                                : (
                                    <View style={styles.intentNextInner}>
                                      <Text style={[styles.intentNextText, (loading || !canSubmit) && styles.buttonTextDisabled]}>Save MPIN</Text>
                                      <ArrowRight color={(loading || !canSubmit) ? '#CBD5E1' : '#0A182E'} width={10} height={15} />
                                    </View>
                                  )}
                            </Pressable>
                          </View>
                        )
                      : step === 'mpin'
                        ? (
                            <>
                              <Pressable
                                style={({ pressed }) => [
                                  styles.primaryButton,
                                  (loading || !canSubmit) && styles.buttonDisabled,
                                  pressed && styles.buttonPressed,
                                ]}
                                disabled={loading || !canSubmit}
                                onPress={() => void handleLoginMpin()}
                              >
                                {loading
                                  ? <ActivityIndicator size="small" color="#0A182E" />
                                  : (
                                      <View style={styles.buttonInner}>
                                        <Text style={styles.buttonText}>Sign In</Text>
                                        <ArrowRight color="#0A182E" width={10} height={16} />
                                      </View>
                                    )}
                              </Pressable>
                              <View style={styles.otpLinks}>
                                <Pressable onPress={() => setStep('phone')} disabled={loading} hitSlop={8}>
                                  <Text style={styles.tealLink}>Change Number</Text>
                                </Pressable>
                                <Pressable onPress={() => void handleSendOtp(true)} disabled={loading} hitSlop={8}>
                                  <Text style={styles.tealLink}>Forgot MPIN? Login with OTP</Text>
                                </Pressable>
                              </View>
                            </>
                          )
                        : null}
                  </>
                );
              })()}

              {step === 'otp' && (
                <>
                  <Pressable
                    style={styles.otpBoxesRow}
                    onPress={() => otpInputRef.current?.focus()}
                  >
                    {[0, 1, 2, 3].map((idx) => {
                      const char = otp[idx] || '';
                      const isCurrent = otp.length === idx || (otp.length === 4 && idx === 3);
                      return (
                        <View
                          key={idx}
                          style={[
                            styles.otpBox,
                            Boolean(char) && styles.otpBoxFilled,
                            isCurrent && styles.otpBoxActive,
                          ]}
                        >
                          <Text style={styles.otpBoxText}>{char}</Text>
                        </View>
                      );
                    })}
                    <TextInput
                      ref={otpInputRef}
                      value={otp}
                      onChangeText={handleOtpChange}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="sms-otp"
                      maxLength={4}
                      autoFocus
                      editable={!loading}
                      caretHidden
                      style={styles.otpHiddenInput}
                    />
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (loading || otp.length !== 4) && styles.buttonDisabled,
                      pressed && styles.buttonPressed,
                    ]}
                    disabled={loading || otp.length !== 4}
                    onPress={() => void handleVerifyOtp()}
                  >
                    {loading
                      ? <ActivityIndicator size="small" color="#0A182E" />
                      : (
                          <View style={styles.buttonInner}>
                            <Text style={styles.buttonText}>Verify & Continue</Text>
                            <ArrowRight color="#0A182E" width={10} height={16} />
                          </View>
                        )}
                  </Pressable>
                  <View style={styles.otpLinks}>
                    <Pressable onPress={() => setStep('phone')} disabled={loading} hitSlop={8}>
                      <Text style={styles.tealLink}>Change Number</Text>
                    </Pressable>
                    <Pressable onPress={() => void handleSendOtp(forgotMpin)} disabled={loading} hitSlop={8}>
                      <Text style={styles.tealLink}>Resend OTP</Text>
                    </Pressable>
                  </View>
                </>
              )}

              {step === 'role' && (
                <>
                  <View style={styles.visualRoleGroup}>
                    <Pressable
                      style={[styles.visualRoleCard, selectedRole === 'student' && styles.visualRoleCardActive]}
                      onPress={() => setSelectedRole('student')}
                    >
                      <Image
                        source={PARENT_PORTRAIT}
                        style={styles.visualRoleImage}
                        contentFit="contain"
                        contentPosition="bottom right"
                      />
                      <Text style={styles.visualRoleTitle}>{'Parent /\nStudent'}</Text>
                      <View style={[styles.checkBadge, selectedRole === 'student' ? styles.checkBadgeActive : styles.checkBadgeEmpty]}>
                        {selectedRole === 'student' ? <Text style={styles.checkMark}>✓</Text> : null}
                      </View>
                    </Pressable>

                    <Pressable
                      style={[styles.visualRoleCard, selectedRole === 'teacher' && styles.visualRoleCardActive]}
                      onPress={() => setSelectedRole('teacher')}
                    >
                      <Image
                        source={TEACHER_PORTRAIT}
                        style={[styles.visualRoleImage, styles.teacherRoleImage]}
                        contentFit="contain"
                        contentPosition="bottom right"
                      />
                      <Text style={styles.visualRoleTitle}>Teacher</Text>
                      <View style={[styles.checkBadge, selectedRole === 'teacher' ? styles.checkBadgeActive : styles.checkBadgeEmpty]}>
                        {selectedRole === 'teacher' ? <Text style={styles.checkMark}>✓</Text> : null}
                      </View>
                    </Pressable>
                  </View>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryButton,
                      loading && styles.buttonDisabled,
                      pressed && styles.buttonPressed,
                    ]}
                    disabled={loading}
                    onPress={() => void handleCompleteSignup()}
                  >
                    {loading
                      ? <ActivityIndicator size="small" color="#0A182E" />
                      : (
                          <View style={styles.buttonInner}>
                            <Text style={styles.buttonText}>Continue</Text>
                            <ArrowRight color="#0A182E" width={10} height={16} />
                          </View>
                        )}
                  </Pressable>
                </>
              )}

              {step === 'intent' && (
                <>
                  <View style={styles.roleGroup}>
                    <Pressable
                      style={[styles.intentCard, lookingFor === 'child' && styles.roleCardActive]}
                      onPress={() => setLookingFor('child')}
                    >
                      <Image
                        source={PARENTS_WITH_CHILD}
                        style={styles.intentImage}
                        contentFit="cover"
                      />
                      <View style={styles.roleTextCol}>
                        <Text style={styles.roleTitle}>Are you a Parent?</Text>
                      </View>
                      {lookingFor === 'child'
                        ? <CheckCircle size={22} color="#35D0BA" />
                        : <View style={styles.radioEmpty} />}
                    </Pressable>
                    <Pressable
                      style={[styles.intentCard, lookingFor === 'self' && styles.roleCardActive]}
                      onPress={() => setLookingFor('self')}
                    >
                      <Image
                        source={STUDENT_WITH_BOOK}
                        style={styles.intentImage}
                        contentFit="cover"
                      />
                      <View style={styles.roleTextCol}>
                        <Text style={styles.roleTitle}>Are you a Student?</Text>
                      </View>
                      {lookingFor === 'self'
                        ? <CheckCircle size={22} color="#35D0BA" />
                        : <View style={styles.radioEmpty} />}
                    </Pressable>
                  </View>
                  <View style={styles.intentNavRow}>
                    <Pressable
                      style={styles.backIconBtn}
                      onPress={() => setStep('role')}
                      disabled={loading}
                      hitSlop={8}
                    >
                      <ArrowLeft width={20} height={20} color="#CBD5E1" />
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [
                        styles.intentNextBtn,
                        loading && styles.buttonDisabled,
                        pressed && styles.buttonPressed,
                      ]}
                      disabled={loading}
                      onPress={() => void handleCompleteSignup(lookingFor)}
                    >
                      {loading
                        ? <ActivityIndicator size="small" color="#0A182E" />
                        : (
                            <View style={styles.intentNextInner}>
                              <Text style={styles.intentNextText}>Next</Text>
                              <ArrowRight color="#0A182E" width={10} height={15} />
                            </View>
                          )}
                    </Pressable>
                  </View>
                </>
              )}

            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Image
        source={BOTTOM_WAVE}
        style={styles.bottomWave}
        contentFit="cover"
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: { flex: 1, backgroundColor: '#101D36' },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 28,
    zIndex: 2,
  },
  scrollContentKeyboard: { justifyContent: 'flex-start', paddingTop: 20, paddingBottom: 180 },
  centerContainer: { width: '100%', maxWidth: 400, alignItems: 'center' },
  heroContainer: { width: '100%', height: 150, marginBottom: 12, alignItems: 'center', justifyContent: 'center' },
  heroContainerCompact: { height: 90, marginBottom: 8 },
  heroImage: { width: '100%', height: '100%' },
  formContent: { width: '100%' },
  whoTitle: {
    fontFamily: 'Inter',
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 22,
  },
  visualRoleGroup: { gap: 16, marginBottom: 22 },
  visualRoleCard: {
    height: 154,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#475569',
    backgroundColor: '#23324D',
    justifyContent: 'center',
    paddingLeft: 20,
    overflow: 'hidden',
    position: 'relative',
  },
  visualRoleCardActive: {
    borderWidth: 2,
    borderColor: '#35D0BA',
    backgroundColor: '#0E4C53',
  },
  visualRoleImage: {
    position: 'absolute',
    right: -4,
    bottom: 0,
    width: '68%',
    height: '96%',
  },
  teacherRoleImage: {
    bottom: -12,
    height: '102%',
  },
  visualRoleTitle: {
    fontFamily: 'Inter',
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 28,
    zIndex: 2,
  },
  checkBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  checkBadgeActive: { backgroundColor: '#35D0BA' },
  checkBadgeEmpty: { borderWidth: 1.5, borderColor: '#94A3B8', backgroundColor: 'rgba(15,23,42,0.35)' },
  checkMark: { color: '#0A182E', fontSize: 13, fontWeight: '900' },
  tagline: {
    fontFamily: 'Inter',
    fontSize: 15,
    fontWeight: '500',
    color: '#CBD5E1',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  primaryButton: {
    height: 52,
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonDisabled: { backgroundColor: '#1E3A4C', borderWidth: 1, borderColor: '#33556D' },
  buttonTextDisabled: { color: '#CBD5E1' },
  buttonPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  buttonInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: 'Inter', fontSize: 17, fontWeight: '700', color: '#0A182E', marginRight: 8 },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 20,
    position: 'relative',
  },
  otpBox: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#2B416D',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: {
    borderColor: '#35D0BA',
    backgroundColor: 'rgba(53, 208, 186, 0.1)',
  },
  otpBoxActive: {
    borderColor: '#35D0BA',
    borderWidth: 2,
  },
  otpBoxText: {
    fontFamily: 'Inter',
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  otpHiddenInput: {
    position: 'absolute',
    inset: 0,
    opacity: 0.01,
    color: 'transparent',
  },
  otpLinks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  mpinFieldLabel: {
    fontFamily: 'Inter',
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 8,
  },
  mpinErrorText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '600',
    color: '#F87171',
    marginTop: -10,
    marginBottom: 14,
  },
  tealLink: { fontFamily: 'Inter', fontSize: 14, fontWeight: '500', color: '#35D0BA' },
  roleGroup: { gap: 14, marginBottom: 20 },
  intentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1.5,
    borderColor: '#2B416D',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  intentImage: {
    width: 82,
    height: 82,
    borderRadius: 14,
  },
  roleCardActive: {
    borderColor: '#35D0BA',
    backgroundColor: 'rgba(53, 208, 186, 0.14)',
  },
  roleTextCol: { flex: 1 },
  roleTitle: { fontFamily: 'Inter', color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginBottom: 3 },
  roleDesc: { fontFamily: 'Inter', color: '#94A3B8', fontSize: 12, lineHeight: 17 },
  radioEmpty: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#475569',
  },
  intentNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  backIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  intentNextBtn: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  intentNextInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  intentNextText: { fontFamily: 'Inter', fontSize: 15, fontWeight: '800', color: '#0A182E' },
  switchBtn: { marginTop: 22, alignItems: 'center' },
  orDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 14,
  },
  orDividerLine: { flex: 1, height: 1, backgroundColor: '#2B416D' },
  orDividerText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '700', color: '#8E9EB8' },
  googleButton: {
    height: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#2B416D',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleButtonText: { fontFamily: 'Inter', fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  switchText: { fontFamily: 'Inter', color: '#35D0BA', fontSize: 13, fontWeight: '600' },
  bottomWave: { position: 'absolute', bottom: 0, left: 0, right: 0, width: '100%', height: 90, zIndex: 1 },
});
