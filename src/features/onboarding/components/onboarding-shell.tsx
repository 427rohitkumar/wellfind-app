import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

export type OnboardingShellProps = {
  badge: string;
  step: number;
  totalSteps: number;
  title: string;
  subtitle: string;
  canNext: boolean;
  isSubmitting?: boolean;
  nextLabel?: string;
  onBack?: () => void;
  onNext: () => void;
  onSignOut?: () => void;
  children: React.ReactNode;
};

export function OnboardingShell({
  badge,
  step,
  totalSteps,
  title,
  subtitle,
  canNext,
  isSubmitting = false,
  nextLabel,
  onBack,
  onNext,
  onSignOut,
  children,
}: OnboardingShellProps) {
  const progressPct = Math.round(((step + 1) / totalSteps) * 100);
  const isLast = step === totalSteps - 1;
  const buttonText = nextLabel || (isLast ? 'Save & Complete' : 'Continue');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="light" backgroundColor="#101D36" />
      <KeyboardAvoidingView style={styles.bodyWrap} behavior="padding">
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Text style={styles.badge}>{badge}</Text>
            <View style={styles.headerRight}>
              <Text style={styles.stepText}>
                {`Step ${step + 1} of ${totalSteps}`}
              </Text>
              {onSignOut
                ? (
                    <Pressable onPress={onSignOut} hitSlop={8}>
                      <Text style={styles.signOutLink}>Sign Out</Text>
                    </Pressable>
                  )
                : null}
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>

        <View style={styles.footer}>
          {onBack && step > 0
            ? (
                <Pressable style={styles.backBtn} onPress={onBack} disabled={isSubmitting}>
                  <Text style={styles.backBtnText}>Back</Text>
                </Pressable>
              )
            : null}
          <Pressable
            style={[
              styles.nextBtn,
              (!canNext || isSubmitting) && styles.nextBtnDisabled,
            ]}
            disabled={!canNext || isSubmitting}
            onPress={onNext}
          >
            {isSubmitting
              ? <ActivityIndicator color="#0A182E" />
              : <Text style={styles.nextBtnText}>{buttonText}</Text>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#101D36' },
  flex: { flex: 1 },
  bodyWrap: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#101D36',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  badge: {
    backgroundColor: 'rgba(53, 208, 186, 0.16)',
    color: '#35D0BA',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    textTransform: 'uppercase',
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  signOutLink: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  progressTrack: {
    height: 6,
    backgroundColor: '#263B63',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressFill: { height: '100%', backgroundColor: '#35D0BA', borderRadius: 999 },
  title: { color: '#FFFFFF', fontSize: 21, fontWeight: '800', marginBottom: 4 },
  subtitle: { color: '#94A3B8', fontSize: 13, lineHeight: 19 },
  body: { padding: 18, paddingBottom: 28, gap: 16 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: { color: '#334155', fontSize: 15, fontWeight: '700' },
  nextBtn: {
    flex: 1,
    backgroundColor: '#35D0BA',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnDisabled: { opacity: 0.5 },
  nextBtnText: { color: '#0A182E', fontSize: 15, fontWeight: '800' },
});
