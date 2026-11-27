/* eslint-disable max-lines-per-function */
import type { MyApplication } from '../teaching-api';
import * as React from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Camera,
  CheckCircle,
  Clock,
  Lock,
  ShieldCheck,
} from '@/components/ui/icons';
import {
  Badge,
  Button,
  Card,
  COLORS,
  InfoRow,
  QueryState,
  Screen,
  SectionTitle,
} from '@/components/wf';
import { client, getErrorMessage } from '@/lib/api/client';
import {
  useCreatePaymentOrder,
  useMyApplication,
  useSubmitPayment,
  useUploadDocuments,
} from '../teaching-api';

type Step = {
  key: string;
  label: string;
  note: string;
  state: 'done' | 'active' | 'idle' | 'blocked';
  at: string | null;
};

function when(v?: string | null) {
  if (!v)
    return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

function getImagePicker(): any {
  try {
    return require('expo-image-picker');
  }
  catch (e) {
    console.warn('ImagePicker module not loaded:', e);
    return null;
  }
}

/** Stepper model: Under review, Shortlisted, Registration payment, Approved. */
function buildSteps(app: MyApplication): Step[] {
  const s = app.status;
  const fee = app.registrationFee?.status;
  const feeDone = fee === 'paid' || fee === 'waived';
  const shortlisted = ['shortlisted', 'evaluation_completed', 'approved'].includes(s);
  const approved = s === 'approved';
  const rejected = s === 'rejected';
  const reached = (to: string) => app.history?.find(h => h.to === to)?.at ?? null;

  let payNote = 'Opens after you are shortlisted.';
  if (fee === 'waived')
    payNote = 'Fee skipped for your application.';
  else if (fee === 'paid')
    payNote = 'Registration fee received.';
  else if (fee === 'submitted')
    payNote = 'Payment submitted. Verification pending.';
  else if (shortlisted)
    payNote = 'Pay the registration fee (valid for 1 year) to continue.';

  return [
    {
      key: 'under_review',
      label: 'Under review',
      note: 'Our team reviews your profile and contacts you.',
      state: shortlisted ? 'done' : rejected ? 'blocked' : 'active',
      at: reached('under_review') ?? app.submittedAt,
    },
    {
      key: 'shortlisted',
      label: 'Shortlisted',
      note: shortlisted
        ? 'You are shortlisted for the next steps.'
        : 'Shortlisting is decided after the review.',
      state: shortlisted ? 'done' : 'idle',
      at: reached('shortlisted'),
    },
    {
      key: 'payment',
      label: 'Registration payment',
      note: payNote,
      state: feeDone && shortlisted ? 'done' : shortlisted && !rejected ? 'active' : 'idle',
      at: feeDone ? (app.registrationFee.paidAt ?? null) : (app.registrationFee?.submittedAt ?? null),
    },
    {
      key: 'approved',
      label: 'Approved',
      note: approved
        ? 'Welcome aboard! Your teacher profile is active.'
        : 'Final approval by the Wellfind team.',
      state: approved ? 'done' : shortlisted && feeDone && !rejected ? 'active' : 'idle',
      at: reached('approved'),
    },
  ];
}

function stageLabel(app: MyApplication) {
  if (app.approved)
    return 'Approved';
  if (app.rejected)
    return 'Closed';
  if (app.status === 'shortlisted' || app.status === 'evaluation_completed') {
    return ['paid', 'waived'].includes(app.registrationFee.status)
      ? 'Awaiting approval'
      : 'Shortlisted';
  }
  return 'Under review';
}

const DOT = { done: '#16A34A', active: '#0284C7', idle: '#CBD5E1', blocked: '#DC2626' } as const;

export function ApplicationScreen() {
  const insets = useSafeAreaInsets();
  const q = useMyApplication();
  const app = q.data;
  const steps = app ? buildSteps(app) : [];

  const uploadDocs = useUploadDocuments();
  const createOrder = useCreatePaymentOrder();
  const submitPayment = useSubmitPayment();

  const [uploadingField, setUploadingField] = React.useState<string | null>(null);
  const [startingPayment, setStartingPayment] = React.useState(false);
  const [utrRef, setUtrRef] = React.useState('');

  const feeStatus = app?.registrationFee?.status || 'pending';
  const isShortlisted = ['shortlisted', 'evaluation_completed', 'approved'].includes(app?.status || '');
  const canPay = (isShortlisted && (feeStatus === 'pending' || feeStatus === 'submitted')) || Boolean(app?.payment?.canPay);
  const feeAmount = app?.registrationFee?.amount || 1000;

  const pickDocument = async (field: 'aadhaarDocument' | 'qualificationDocument') => {
    try {
      const picker = getImagePicker();
      if (!picker) {
        Alert.alert('Rebuild Required', 'Camera module not loaded. Please restart the app.');
        return;
      }

      const perm = await picker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission required', 'Please grant photo library access to upload documents.');
        return;
      }

      const result = await picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const formData = new FormData();
        const filename = asset.fileName || `${field}-${Date.now()}.jpg`;
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1].toLowerCase()}` : 'image/jpeg';

        formData.append(field, {
          uri: asset.uri,
          name: filename,
          type,
        } as any);

        setUploadingField(field);
        uploadDocs.mutate(formData, {
          onSuccess: () => {
            setUploadingField(null);
            showMessage({
              message: `${field === 'aadhaarDocument' ? 'Aadhaar card' : 'Degree certificate'} uploaded successfully.`,
              type: 'success',
            });
          },
          onError: (err) => {
            setUploadingField(null);
            showMessage({ message: getErrorMessage(err), type: 'danger' });
          },
        });
      }
    }
    catch (e) {
      setUploadingField(null);
      showMessage({ message: getErrorMessage(e), type: 'danger' });
    }
  };

  const payOnline = () => {
    setStartingPayment(true);
    createOrder.mutate(undefined, {
      onSuccess: async (order) => {
        setStartingPayment(false);
        try {
          const apiBase = client.defaults.baseURL || 'http://10.0.2.2:3004';
          const checkoutUrl = `${apiBase}/api/payments/razorpay/checkout?orderId=${order.orderId}`;
          await Linking.openURL(checkoutUrl);
        }
        catch {
          showMessage({ message: 'Could not open checkout page in browser.', type: 'danger' });
        }
      },
      onError: (err) => {
        setStartingPayment(false);
        showMessage({ message: getErrorMessage(err), type: 'danger' });
      },
    });
  };

  const payViaUpi = async (upiLink: string) => {
    try {
      await Linking.openURL(upiLink);
    }
    catch {
      Alert.alert(
        'UPI App Error',
        'Could not open a UPI app. You can copy the UPI ID or pay online using Razorpay.',
      );
    }
  };

  const submitUtr = () => {
    if (!utrRef.trim() || utrRef.trim().length < 4) {
      Alert.alert('Reference Required', 'Please enter a valid 12-digit UPI / UTR transaction reference number.');
      return;
    }
    submitPayment.mutate(
      { method: 'upi', transactionRef: utrRef.trim() },
      {
        onSuccess: () => {
          setUtrRef('');
          showMessage({
            message: 'Payment details submitted! Verification is pending.',
            type: 'success',
          });
        },
        onError: (err) => {
          showMessage({ message: getErrorMessage(err), type: 'danger' });
        },
      },
    );
  };

  const aadhaarDoc = app?.documents?.aadhaar;
  const qualDoc = app?.documents?.qualification;

  return (
    <Screen
      title="Application Status"
      subtitle="Follow your application & next steps"
      refreshing={q.isRefetching}
      onRefresh={() => q.refetch()}
      bottomInset={insets.bottom + 70}
    >
      <QueryState
        isLoading={q.isLoading}
        error={q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => q.refetch()}
        isEmpty={!app}
        emptyTitle="No application found"
        emptyMessage="We could not find your application."
      >
        {app && (
          <>
            {/* Progress Stepper Card */}
            <Card>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeaderTitle}>Progress</Text>
                <Badge
                  label={stageLabel(app)}
                  tone={app.approved ? 'ok' : app.rejected ? 'danger' : 'info'}
                />
              </View>
              {steps.map((st, i) => (
                <View key={st.key} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ alignItems: 'center' }}>
                    <View
                      style={[
                        styles.stepDot,
                        { backgroundColor: DOT[st.state] },
                      ]}
                    >
                      {st.state === 'done'
                        ? (
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>✓</Text>
                          )
                        : null}
                    </View>
                    {i < steps.length - 1
                      ? (
                          <View style={styles.stepLine} />
                        )
                      : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: 14 }}>
                    <Text
                      style={{
                        fontWeight: '700',
                        color: st.state === 'idle' ? COLORS.muted : COLORS.text,
                      }}
                    >
                      {st.label}
                    </Text>
                    <Text style={{ color: COLORS.muted, fontSize: 12, marginTop: 1 }}>
                      {st.note}
                    </Text>
                    {st.at
                      ? (
                          <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 1 }}>
                            {when(st.at)}
                          </Text>
                        )
                      : null}
                  </View>
                </View>
              ))}
            </Card>

            {/* Registration Payment Gateway Card */}
            <SectionTitle>Registration Fee</SectionTitle>
            <Card>
              <View style={styles.feeHeader}>
                <View>
                  <Text style={styles.feeTitle}>Annual Registration</Text>
                  <Text style={styles.feeSub}>Valid for 1 full academic year</Text>
                </View>
                <Text style={styles.feeAmount}>
                  ₹
                  {Number(feeAmount).toLocaleString('en-IN')}
                </Text>
              </View>

              {/* Payment Status Banners */}
              {feeStatus === 'paid'
                ? (
                    <View style={styles.paidBanner}>
                      <ShieldCheck color="#16A34A" size={22} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.paidTitle}>Payment Received & Confirmed</Text>
                        <Text style={styles.paidSub}>
                          Registration fee is settled
                          {app.registrationFee.paidAt ? ` on ${when(app.registrationFee.paidAt)}` : ''}
                          .
                        </Text>
                      </View>
                    </View>
                  )
                : feeStatus === 'waived'
                  ? (
                      <View style={styles.paidBanner}>
                        <CheckCircle color="#16A34A" size={22} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.paidTitle}>Registration Fee Waived</Text>
                          <Text style={styles.paidSub}>No fee is required for your application.</Text>
                        </View>
                      </View>
                    )
                  : feeStatus === 'submitted'
                    ? (
                        <View style={styles.submittedBanner}>
                          <Clock color="#D97706" size={22} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.submittedTitle}>Payment Under Verification</Text>
                            <Text style={styles.submittedSub}>
                              Ref:
                              {' '}
                              {app.registrationFee.transactionRef || 'Submitted'}
                              . Our team is verifying it.
                            </Text>
                          </View>
                        </View>
                      )
                    : !isShortlisted
                        ? (
                            <View style={styles.lockedBanner}>
                              <Lock color="#94A3B8" size={20} />
                              <View style={{ flex: 1 }}>
                                <Text style={styles.lockedTitle}>Opens After Shortlisting</Text>
                                <Text style={styles.lockedSub}>
                                  Once your profile is reviewed and shortlisted, you can pay the registration fee here.
                                </Text>
                              </View>
                            </View>
                          )
                        : canPay
                          ? (
                              <View style={styles.payActionContainer}>
                                {/* Option 1: Razorpay Online Payment */}
                                <Button
                                  label={startingPayment ? 'Opening payment gateway…' : `Pay ₹${feeAmount} via Razorpay`}
                                  onPress={payOnline}
                                  loading={startingPayment}
                                  style={styles.razorpayBtn}
                                  textStyle={styles.razorpayBtnText}
                                />
                                <Text style={styles.gatewayHint}>
                                  Instant online payment via UPI, Cards & NetBanking (Razorpay Secured).
                                </Text>

                                {/* Option 2: Direct UPI Pay & UTR Submission */}
                                {app.payment?.instructions?.upiId
                                  ? (
                                      <View style={styles.upiBox}>
                                        <View style={styles.upiHeader}>
                                          <Text style={styles.upiLabel}>Pay directly via UPI:</Text>
                                          <Text style={styles.upiId}>{app.payment.instructions.upiId}</Text>
                                        </View>
                                        {app.payment.instructions.upiLink
                                          ? (
                                              <Pressable
                                                onPress={() => payViaUpi(app.payment!.instructions.upiLink!)}
                                                style={styles.openUpiBtn}
                                              >
                                                <Text style={styles.openUpiBtnText}>⚡ Open UPI App (GPay / PhonePe / Paytm)</Text>
                                              </Pressable>
                                            )
                                          : null}

                                        <Text style={styles.utrPrompt}>
                                          After payment, enter your 12-digit UTR / Reference number:
                                        </Text>
                                        <TextInput
                                          value={utrRef}
                                          onChangeText={setUtrRef}
                                          placeholder="e.g. 412345678901"
                                          placeholderTextColor="#94A3B8"
                                          keyboardType="number-pad"
                                          style={styles.utrInput}
                                        />
                                        <Button
                                          label="Submit Payment Details"
                                          variant="outline"
                                          onPress={submitUtr}
                                          loading={submitPayment.isPending}
                                          disabled={utrRef.trim().length < 4}
                                        />
                                      </View>
                                    )
                                  : null}
                              </View>
                            )
                          : null}
            </Card>

            {/* KYC Documents Card */}
            <SectionTitle>KYC Documents</SectionTitle>
            <Card>
              {/* Aadhaar Row */}
              <View style={styles.docRow}>
                <View style={styles.docInfo}>
                  <Text style={styles.docTitle}>Aadhaar Card</Text>
                  <Text style={styles.docSub}>Government identity proof</Text>
                  {aadhaarDoc?.uploaded
                    ? (
                        <Text style={styles.docUploadedText}>
                          ✓ Uploaded
                          {' '}
                          {aadhaarDoc.fileName ? `(${aadhaarDoc.fileName})` : ''}
                        </Text>
                      )
                    : (
                        <Text style={styles.docPendingText}>Not uploaded yet</Text>
                      )}
                </View>
                <Pressable
                  onPress={() => pickDocument('aadhaarDocument')}
                  disabled={uploadingField === 'aadhaarDocument'}
                  style={({ pressed }) => [
                    styles.uploadBtn,
                    aadhaarDoc?.uploaded && styles.replaceBtn,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  {uploadingField === 'aadhaarDocument'
                    ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      )
                    : (
                        <>
                          <Camera color={aadhaarDoc?.uploaded ? COLORS.teal : '#FFFFFF'} size={14} />
                          <Text
                            style={[
                              styles.uploadBtnText,
                              aadhaarDoc?.uploaded && styles.replaceBtnText,
                            ]}
                          >
                            {aadhaarDoc?.uploaded ? 'Replace' : 'Upload'}
                          </Text>
                        </>
                      )}
                </Pressable>
              </View>

              <View style={styles.docDivider} />

              {/* Highest Qualification Row */}
              <View style={styles.docRow}>
                <View style={styles.docInfo}>
                  <Text style={styles.docTitle}>Degree / Certificate</Text>
                  <Text style={styles.docSub}>Marksheet or degree certificate</Text>
                  {qualDoc?.uploaded
                    ? (
                        <Text style={styles.docUploadedText}>
                          ✓ Uploaded
                          {' '}
                          {qualDoc.fileName ? `(${qualDoc.fileName})` : ''}
                        </Text>
                      )
                    : (
                        <Text style={styles.docPendingText}>Not uploaded yet</Text>
                      )}
                </View>
                <Pressable
                  onPress={() => pickDocument('qualificationDocument')}
                  disabled={uploadingField === 'qualificationDocument'}
                  style={({ pressed }) => [
                    styles.uploadBtn,
                    qualDoc?.uploaded && styles.replaceBtn,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  {uploadingField === 'qualificationDocument'
                    ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      )
                    : (
                        <>
                          <Camera color={qualDoc?.uploaded ? COLORS.teal : '#FFFFFF'} size={14} />
                          <Text
                            style={[
                              styles.uploadBtnText,
                              qualDoc?.uploaded && styles.replaceBtnText,
                            ]}
                          >
                            {qualDoc?.uploaded ? 'Replace' : 'Upload'}
                          </Text>
                        </>
                      )}
                </Pressable>
              </View>
            </Card>

            {/* Application Details Card */}
            <SectionTitle>Your Details</SectionTitle>
            <Card>
              <InfoRow label="Name" value={app.fullName} />
              <InfoRow label="Subject" value={app.primarySubject} />
              <InfoRow label="Class level" value={app.classLevel} />
              <InfoRow label="Locality" value={app.teachingLocality} />
              <InfoRow label="Applied on" value={when(app.submittedAt)} />
            </Card>
          </>
        )}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardHeaderTitle: {
    fontWeight: '800',
    color: COLORS.text,
    fontSize: 15,
  },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: {
    width: 2,
    flex: 1,
    minHeight: 28,
    backgroundColor: '#E2E8F0',
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  docInfo: {
    flex: 1,
    paddingRight: 10,
  },
  docTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  docSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 1,
  },
  docUploadedText: {
    fontSize: 11,
    color: '#16A34A',
    fontWeight: '600',
    marginTop: 3,
  },
  docPendingText: {
    fontSize: 11,
    color: '#D97706',
    fontWeight: '500',
    marginTop: 3,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  replaceBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  uploadBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  replaceBtnText: {
    color: COLORS.teal,
  },
  docDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  feeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  feeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  feeSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 1,
  },
  feeAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.teal,
  },
  paidBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 12,
    borderRadius: 12,
  },
  paidTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#16A34A',
  },
  paidSub: {
    fontSize: 12,
    color: '#15803D',
    marginTop: 2,
  },
  submittedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 12,
    borderRadius: 12,
  },
  submittedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#D97706',
  },
  submittedSub: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
  },
  lockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    borderRadius: 12,
  },
  lockedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  lockedSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  payActionContainer: {
    gap: 12,
  },
  razorpayBtn: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  razorpayBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  gatewayHint: {
    fontSize: 11,
    color: COLORS.muted,
    textAlign: 'center',
    marginTop: -4,
  },
  upiBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
    gap: 8,
  },
  upiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  upiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
  upiId: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.teal,
    fontFamily: 'monospace',
  },
  openUpiBtn: {
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  openUpiBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
  },
  utrPrompt: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '600',
    marginTop: 4,
  },
  utrInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: COLORS.text,
  },
});
