import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Button, Card, COLORS, Field, Screen } from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { getErrorMessage } from '@/lib/api/client';
import { DELETE_DATA_URL, useDeleteAccount } from './api';

const DELETED = [
  'Your login and profile photo',
  'Uploaded documents (ID and qualification proofs)',
  'Notifications and registered devices',
  'Your name, phone number and e-mail on your application, profile and payment records',
];
const KEPT = [
  'Payment amounts, receipts and payout records, without your name or contact details (kept for accounting and tax rules)',
  'Anonymous class history, so students and records stay consistent',
];

/** Account deletion: explains what happens, then asks for the password and the word DELETE. */
export function DeleteAccountScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const signOut = useAuthStore.use.signOut();
  const del = useDeleteAccount();
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const canSubmit = password.length > 0 && confirm.trim() === 'DELETE' && !del.isPending;

  const submit = () => {
    setError(null);
    del.mutate(
      { password },
      {
        onSuccess: () => {
          qc.clear();
          signOut();
          showMessage({ message: 'Your account and personal data were deleted.', type: 'success' });
          router.replace('/login');
        },
        onError: err => setError(getErrorMessage(err, 'We could not delete your account. Please try again.')),
      },
    );
  };

  return (
    <Screen title="Delete account" onBack={() => router.back()} showActions={false}>
      <Card style={styles.warn}>
        <Text style={styles.warnTitle}>This cannot be undone</Text>
        <Text style={styles.text}>
          Your account will be closed and you will be signed out on every device. You will not be able to sign in again.
        </Text>
      </Card>

      <Card>
        <Text style={styles.heading}>What we delete</Text>
        {DELETED.map(t => <Text key={t} style={styles.item}>{`•  ${t}`}</Text>)}
        <Text style={[styles.heading, { marginTop: 14 }]}>What we keep</Text>
        {KEPT.map(t => <Text key={t} style={styles.item}>{`•  ${t}`}</Text>)}
      </Card>

      <Card>
        <Field
          label="Your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter your password"
          textContentType="password"
        />
        <Field
          label="Type DELETE to confirm"
          value={confirm}
          onChangeText={setConfirm}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="DELETE"
        />
        {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
        <Button
          label="Delete my account"
          variant="danger"
          onPress={submit}
          loading={del.isPending}
          disabled={!canSubmit}
          style={{ marginTop: 4 }}
        />
        <Button label="Cancel" variant="outline" onPress={() => router.back()} style={{ marginTop: 10 }} />
      </Card>

      <Text style={styles.footer}>
        Need help, or want your data deleted without signing in?
        {' '}
        <Text style={styles.link} onPress={() => void Linking.openURL(DELETE_DATA_URL)}>{DELETE_DATA_URL}</Text>
      </Text>
      <View style={{ height: 16 }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  warn: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  warnTitle: { fontSize: 15, fontWeight: '800', color: COLORS.danger, marginBottom: 4 },
  text: { fontSize: 13, lineHeight: 19, color: COLORS.text },
  heading: { fontSize: 13, fontWeight: '800', color: COLORS.navy, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  item: { fontSize: 13, lineHeight: 19, color: COLORS.text, marginBottom: 3 },
  error: { color: COLORS.danger, fontSize: 13, fontWeight: '600', marginBottom: 10 },
  footer: { fontSize: 12, lineHeight: 18, color: COLORS.muted, textAlign: 'center', marginTop: 8 },
  link: { color: COLORS.teal, fontWeight: '700' },
});
