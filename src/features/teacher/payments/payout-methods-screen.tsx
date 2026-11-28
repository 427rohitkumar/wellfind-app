/* eslint-disable max-lines-per-function */
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import * as React from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Check,
  CheckCircle,
  Close,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  Pencil,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Trash,
  UserRound,
  Wallet,
} from '@/components/ui/icons';
import { Badge, Card, COLORS, Screen } from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { useMyApplication, useTeacherMe } from '@/features/teacher/teaching-api';
import { client, unwrap } from '@/lib/api/client';
import { getItem, setItem } from '@/lib/storage';

export type PayoutMethod = {
  id: string;
  type: 'bank' | 'upi';
  accountHolderName: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  accountType?: 'savings' | 'current';
  branchName?: string;
  upiId?: string;
  qrCodeUrl?: string;
  qrFileName?: string;
  isPrimary: boolean;
  createdAt?: string;
};

const POPULAR_BANKS = [
  'State Bank of India',
  'HDFC Bank',
  'ICICI Bank',
  'Punjab National Bank',
  'Axis Bank',
  'Bank of Baroda',
  'Kotak Mahindra Bank',
  'Canara Bank',
];

const UPI_SUFFIXES = ['@okhdfcbank', '@okaxis', '@okicici', '@oksbi', '@paytm', '@ybl', '@upi'];

/** Formats numbers into standard 4-digit groups: "1234 5678 9012 3456" */
export function formatAccountDigits(val?: string) {
  if (!val)
    return '';
  const digits = String(val).replace(/\D/g, '').slice(0, 18);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** Extracts clean digits without spaces */
export function unformatAccountDigits(val?: string) {
  if (!val)
    return '';
  return String(val).replace(/\D/g, '').slice(0, 18);
}

/** Masked representation with standard 4-digit groups: "•••• •••• •••• 4589" */
export function maskAccountDigits(val?: string) {
  if (!val)
    return '•••• •••• •••• ••••';
  const clean = unformatAccountDigits(val);
  if (clean.length <= 4)
    return clean;
  const last4 = clean.slice(-4);
  const maskedCount = clean.length - 4;
  const chunks: string[] = [];
  for (let i = 0; i < maskedCount; i += 4) {
    const len = Math.min(4, maskedCount - i);
    chunks.push('•'.repeat(len));
  }
  return [...chunks, last4].join(' ');
}

export function PayoutMethodsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAuthStore.use.user();
  const me = useTeacherMe();
  const app = useMyApplication();

  const [methods, setMethods] = React.useState<PayoutMethod[]>([]);
  const [primaryId, setPrimaryId] = React.useState<string | null>(null);
  const [, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  // Modals
  const [isAddEditOpen, setIsAddEditOpen] = React.useState(false);
  const [editingMethod, setEditingMethod] = React.useState<PayoutMethod | null>(null);
  const [viewingMethod, setViewingMethod] = React.useState<PayoutMethod | null>(null);

  const storageKey = `wellfind_teacher_payout_methods_${user?.id || 'default'}`;

  // Load methods
  const loadData = React.useCallback(async () => {
    try {
      // 1. Try local MMKV storage
      const local = getItem<{ methods: PayoutMethod[]; primaryId: string | null }>(storageKey);
      if (local && Array.isArray(local.methods) && local.methods.length > 0) {
        setMethods(local.methods);
        setPrimaryId(local.primaryId || local.methods[0]?.id || null);
        setLoading(false);
        return;
      }

      // 2. Try API fallback
      const res = await client.get('/api/teachers/me/payout-settings');
      const data = unwrap<any>(res.data);
      if (data && Array.isArray(data.methods)) {
        setMethods(data.methods);
        setPrimaryId(data.primaryId || data.methods[0]?.id || null);
      }
    }
    catch {
      // Graceful fallback
    }
    finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [storageKey]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  // Persist methods
  const persistMethods = async (newMethods: PayoutMethod[], newPrimaryId: string | null) => {
    setMethods(newMethods);
    setPrimaryId(newPrimaryId);
    const payload = { methods: newMethods, primaryId: newPrimaryId, updatedAt: new Date().toISOString() };
    await setItem(storageKey, payload);

    try {
      await client.post('/api/teachers/me/payout-settings', payload);
    }
    catch {}
  };

  // Set default method
  const handleSetPrimary = async (methodId: string) => {
    const updated = methods.map(m => ({
      ...m,
      isPrimary: m.id === methodId,
    }));
    await persistMethods(updated, methodId);
    Alert.alert('Default Updated', 'This payout method is now set as your primary destination.');
  };

  // Delete method
  const handleDelete = (methodId: string) => {
    const target = methods.find(m => m.id === methodId);
    const label = target?.type === 'bank' ? `${target.bankName} (•••• ${target.accountNumber?.slice(-4) || 'Account'})` : `UPI (${target?.upiId || 'Payment Method'})`;

    Alert.alert('Remove Payout Method', `Are you sure you want to remove ${label}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const updated = methods.filter(m => m.id !== methodId);
          let newPrimary = primaryId;
          if (primaryId === methodId) {
            newPrimary = updated[0]?.id || null;
            if (updated[0])
              updated[0].isPrimary = true;
          }
          await persistMethods(updated, newPrimary);
        },
      },
    ]);
  };

  // Save from Add/Edit Modal
  const handleSaveMethod = async (methodData: Partial<PayoutMethod>) => {
    let updated: PayoutMethod[] = [];
    let newPrimary = primaryId;

    if (editingMethod) {
      updated = methods.map(m => (m.id === editingMethod.id ? { ...m, ...methodData } as PayoutMethod : m));
      if (methodData.isPrimary) {
        updated = updated.map(m => ({ ...m, isPrimary: m.id === editingMethod.id }));
        newPrimary = editingMethod.id;
      }
    }
    else {
      const newMethod: PayoutMethod = {
        id: `method_${Date.now()}`,
        type: methodData.type || 'bank',
        accountHolderName: methodData.accountHolderName || '',
        bankName: methodData.bankName,
        accountNumber: methodData.accountNumber,
        ifscCode: methodData.ifscCode,
        accountType: methodData.accountType,
        branchName: methodData.branchName,
        upiId: methodData.upiId,
        qrCodeUrl: methodData.qrCodeUrl,
        qrFileName: methodData.qrFileName,
        isPrimary: Boolean(methodData.isPrimary || methods.length === 0),
        createdAt: new Date().toISOString(),
      };

      if (newMethod.isPrimary || methods.length === 0) {
        updated = methods.map(m => ({ ...m, isPrimary: false }));
        updated.push(newMethod);
        newPrimary = newMethod.id;
      }
      else {
        updated = [...methods, newMethod];
      }
    }

    await persistMethods(updated, newPrimary);
    setIsAddEditOpen(false);
    setEditingMethod(null);
  };

  const primaryMethod = methods.find(m => m.id === primaryId) || methods[0];
  const teacherFullName = me.data?.name || app.data?.fullName || user?.name || '';

  return (
    <Screen
      title="Payout Methods"
      subtitle="Bank accounts & UPI for receiving payouts"
      onBack={() => router.back()}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void loadData();
      }}
      bottomInset={insets.bottom + 20}
    >
      {/* 1. Default Payout Overview Banner */}
      <View style={styles.summaryBanner}>
        <View style={styles.summaryTop}>
          <View style={styles.summaryIconBox}>
            <Landmark color={COLORS.teal} size={22} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.summaryLabel}>DEFAULT PAYOUT DESTINATION</Text>
              {primaryMethod && (
                <View style={styles.activePill}>
                  <Check color="#15803D" size={10} />
                  <Text style={styles.activePillText}>Active</Text>
                </View>
              )}
            </View>
            <Text style={styles.summaryVal} numberOfLines={1}>
              {primaryMethod
                ? primaryMethod.type === 'bank'
                  ? `${primaryMethod.bankName || 'Bank Account'} · A/C ${maskAccountDigits(primaryMethod.accountNumber)}`
                  : `UPI · ${primaryMethod.upiId || 'QR Code'}`
                : 'No default method set yet'}
            </Text>
          </View>
        </View>

        <Text style={styles.summarySub}>
          Disbursed between 1st–5th of every month. Zero processing fee.
        </Text>
      </View>

      {/* 2. Section Header & Add Button */}
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>Saved Payout Methods</Text>
          <Text style={styles.sectionSub}>Admin transfers fees to your default method.</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
          onPress={() => {
            setEditingMethod(null);
            setIsAddEditOpen(true);
          }}
        >
          <Plus color="#FFFFFF" size={16} />
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>

      {/* 3. Empty State or Cards Grid */}
      {methods.length === 0
        ? (
            <Card>
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconBox}>
                  <Wallet color={COLORS.teal} size={32} />
                </View>
                <Text style={styles.emptyTitle}>No payout methods added yet</Text>
                <Text style={styles.emptyText}>
                  Add a direct bank account (NEFT/IMPS) or your UPI ID with QR code so Wellfind administration can transfer your student earnings.
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.emptyCtaBtn, pressed && { opacity: 0.9 }]}
                  onPress={() => {
                    setEditingMethod(null);
                    setIsAddEditOpen(true);
                  }}
                >
                  <Plus color="#FFFFFF" size={16} />
                  <Text style={styles.emptyCtaText}>Add Payout Method</Text>
                </Pressable>
              </View>
            </Card>
          )
        : (
            <View style={{ gap: 14 }}>
              {methods.map((method) => {
                const isPrimary = method.id === primaryId || method.isPrimary;
                return (
                  <View
                    key={method.id}
                    style={[
                      styles.methodCard,
                      isPrimary && styles.methodCardPrimary,
                    ]}
                  >
                    {/* Card Header */}
                    <View style={styles.cardHeader}>
                      <View style={styles.cardBrand}>
                        <View style={[styles.avatarBox, method.type === 'bank' ? styles.avatarBank : styles.avatarUpi]}>
                          {method.type === 'bank' ? <Landmark color="#0284C7" size={20} /> : <Smartphone color="#0D9488" size={20} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle} numberOfLines={1}>
                            {method.type === 'bank' ? method.bankName || 'Direct Bank Account' : 'UPI / QR Code Transfer'}
                          </Text>
                          <Text style={styles.cardSubtitle}>
                            {method.type === 'bank' ? `${method.accountType === 'current' ? 'Current' : 'Savings'} Account` : 'Instant Transfer'}
                          </Text>
                        </View>
                      </View>

                      {isPrimary
                        ? (
                            <View style={styles.defaultBadge}>
                              <Text style={styles.defaultBadgeText}>★ Default</Text>
                            </View>
                          )
                        : (
                            <Pressable
                              style={styles.setDefaultBtn}
                              onPress={() => handleSetPrimary(method.id)}
                            >
                              <Text style={styles.setDefaultText}>Set Default</Text>
                            </Pressable>
                          )}
                    </View>

                    {/* Card Details Box */}
                    <View style={styles.detailsBox}>
                      {method.type === 'bank'
                        ? (
                            <>
                              <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>ACCOUNT NUMBER</Text>
                                <Text style={styles.accountNumberText}>{maskAccountDigits(method.accountNumber)}</Text>
                              </View>
                              <View style={styles.metaRow}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.detailLabel}>BENEFICIARY</Text>
                                  <Text style={styles.detailVal} numberOfLines={1}>{method.accountHolderName || '—'}</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.detailLabel}>IFSC CODE</Text>
                                  <Text style={[styles.detailVal, { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }]}>
                                    {method.ifscCode || '—'}
                                  </Text>
                                </View>
                              </View>
                            </>
                          )
                        : (
                            <>
                              <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>UPI ID / VPA</Text>
                                <Text style={[styles.detailVal, { color: COLORS.teal, fontWeight: '700' }]}>{method.upiId || '—'}</Text>
                              </View>
                              <View style={styles.metaRow}>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.detailLabel}>HOLDER NAME</Text>
                                  <Text style={styles.detailVal} numberOfLines={1}>{method.accountHolderName || '—'}</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.detailLabel}>QR CODE</Text>
                                  {method.qrCodeUrl
                                    ? (
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                          <CheckCircle color="#15803D" size={12} />
                                          <Text style={{ fontSize: 12, color: '#15803D', fontWeight: '700' }}>Attached</Text>
                                        </View>
                                      )
                                    : (
                                        <Text style={{ fontSize: 12, color: COLORS.muted }}>None</Text>
                                      )}
                                </View>
                              </View>
                            </>
                          )}
                    </View>

                    {/* Card Footer Actions */}
                    <View style={styles.cardFooter}>
                      <Pressable
                        style={styles.cardActionBtn}
                        onPress={() => setViewingMethod(method)}
                      >
                        <Eye color={COLORS.muted} size={15} />
                        <Text style={styles.cardActionText}>Details</Text>
                      </Pressable>

                      <View style={{ flexDirection: 'row', gap: 12 }}>
                        <Pressable
                          style={styles.cardActionBtn}
                          onPress={() => {
                            setEditingMethod(method);
                            setIsAddEditOpen(true);
                          }}
                        >
                          <Pencil color={COLORS.muted} size={14} />
                          <Text style={styles.cardActionText}>Edit</Text>
                        </Pressable>
                        <Pressable
                          style={styles.cardActionBtn}
                          onPress={() => handleDelete(method.id)}
                        >
                          <Trash color={COLORS.danger} size={14} />
                          <Text style={[styles.cardActionText, { color: COLORS.danger }]}>Remove</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}

              {/* Dotted Add Another Card */}
              <Pressable
                style={styles.addAnotherCard}
                onPress={() => {
                  setEditingMethod(null);
                  setIsAddEditOpen(true);
                }}
              >
                <View style={styles.addAnotherIcon}>
                  <Plus color={COLORS.teal} size={20} />
                </View>
                <Text style={styles.addAnotherTitle}>Add Another Payout Method</Text>
                <Text style={styles.addAnotherSub}>Configure a secondary bank account or UPI ID</Text>
              </Pressable>
            </View>
          )}

      {/* 4. Trust & Security Callout Cards */}
      <View style={{ marginTop: 20, gap: 10 }}>
        <View style={styles.trustCard}>
          <ShieldCheck color={COLORS.teal} size={20} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.trustTitle}>Verified Payout Details</Text>
            <Text style={styles.trustSub}>Used only for your approved fee payouts. Keep your primary method up to date.</Text>
          </View>
        </View>

        <View style={styles.trustCard}>
          <Lock color={COLORS.teal} size={20} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.trustTitle}>Strict Confidentiality (Zero PIN Policy)</Text>
            <Text style={styles.trustSub}>Wellfind will never ask for your UPI PIN, Netbanking password, or OTP.</Text>
          </View>
        </View>
      </View>

      {/* 5. Add / Edit Modal */}
      {isAddEditOpen && (
        <AddEditMethodModal
          visible={isAddEditOpen}
          method={editingMethod}
          defaultName={teacherFullName}
          onClose={() => {
            setIsAddEditOpen(false);
            setEditingMethod(null);
          }}
          onSave={handleSaveMethod}
        />
      )}

      {/* 6. View Details Modal */}
      {viewingMethod && (
        <ViewDetailsModal
          visible={!!viewingMethod}
          method={viewingMethod}
          isPrimary={viewingMethod.id === primaryId}
          onClose={() => setViewingMethod(null)}
          onSetPrimary={() => {
            void handleSetPrimary(viewingMethod.id);
            setViewingMethod(null);
          }}
          onEdit={() => {
            setViewingMethod(null);
            setEditingMethod(viewingMethod);
            setIsAddEditOpen(true);
          }}
        />
      )}
    </Screen>
  );
}

/** Add / Edit Modal */
function AddEditMethodModal({
  visible,
  method,
  defaultName,
  onClose,
  onSave,
}: {
  visible: boolean;
  method: PayoutMethod | null;
  defaultName: string;
  onClose: () => void;
  onSave: (data: Partial<PayoutMethod>) => void;
}) {
  const isEditing = Boolean(method);
  const [methodType, setMethodType] = React.useState<'bank' | 'upi'>(method?.type || 'bank');
  const [accountHolderName, setAccountHolderName] = React.useState(method?.accountHolderName || defaultName || '');
  const [bankName, setBankName] = React.useState(method?.bankName || '');
  const [accountNumber, setAccountNumber] = React.useState(method?.accountNumber ? formatAccountDigits(method.accountNumber) : '');
  const [confirmAccountNumber, setConfirmAccountNumber] = React.useState(method?.accountNumber ? formatAccountDigits(method.accountNumber) : '');
  const [ifscCode, setIfscCode] = React.useState(method?.ifscCode || '');
  const [accountType, setAccountType] = React.useState<'savings' | 'current'>(method?.accountType || 'savings');
  const [branchName, setBranchName] = React.useState(method?.branchName || '');
  const [upiId, setUpiId] = React.useState(method?.upiId || '');
  const [qrCodeUrl, setQrCodeUrl] = React.useState(method?.qrCodeUrl || '');
  const [qrFileName, setQrFileName] = React.useState(method?.qrFileName || '');
  const [isPrimary, setIsPrimary] = React.useState(Boolean(method?.isPrimary));

  const [showAccountNum, setShowAccountNum] = React.useState(true);
  const [error, setError] = React.useState('');

  const rawAccount = unformatAccountDigits(accountNumber);
  const rawConfirm = unformatAccountDigits(confirmAccountNumber);
  const isAccountMatch = rawAccount && rawConfirm ? rawAccount === rawConfirm : true;

  // Pick QR from phone gallery
  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
        base64: true,
      });

      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        const uri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        setQrCodeUrl(uri);
        setQrFileName(asset.fileName || 'QR_Code_Image.jpg');
        setError('');
      }
    }
    catch {
      setError('Could not open image picker.');
    }
  };

  const handleSave = () => {
    setError('');

    if (methodType === 'bank') {
      if (!accountHolderName.trim()) {
        setError('Please enter the Account Holder Name.');
        return;
      }
      if (!bankName.trim()) {
        setError('Please enter the Bank Name.');
        return;
      }
      if (!rawAccount) {
        setError('Please enter the Bank Account Number.');
        return;
      }
      if (rawAccount.length < 9 || rawAccount.length > 18) {
        setError('Bank Account Number must be between 9 and 18 digits.');
        return;
      }
      if (rawAccount !== rawConfirm) {
        setError('Account Number and Confirm Account Number do not match.');
        return;
      }
      if (!ifscCode.trim() || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim())) {
        setError('Please enter a valid 11-character IFSC Code (e.g. SBIN0001234).');
        return;
      }
    }
    else {
      if (!upiId.trim() && !qrCodeUrl) {
        setError('Please enter either a UPI ID or upload your UPI QR Code image.');
        return;
      }
    }

    onSave({
      type: methodType,
      accountHolderName: accountHolderName.trim(),
      bankName: methodType === 'bank' ? bankName.trim() : undefined,
      accountNumber: methodType === 'bank' ? rawAccount : undefined,
      ifscCode: methodType === 'bank' ? ifscCode.trim().toUpperCase() : undefined,
      accountType: methodType === 'bank' ? accountType : undefined,
      branchName: methodType === 'bank' ? branchName.trim() : undefined,
      upiId: methodType === 'upi' ? upiId.trim() : undefined,
      qrCodeUrl: methodType === 'upi' ? qrCodeUrl : undefined,
      qrFileName: methodType === 'upi' ? qrFileName : undefined,
      isPrimary,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalBackdrop}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{isEditing ? 'Edit Payout Method' : 'Add Payout Method'}</Text>
              <Text style={styles.modalSubtitle}>Enter verified banking or UPI details for payouts.</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Close color={COLORS.muted} size={22} />
            </Pressable>
          </View>

          {/* Form Scroll Body */}
          <ScrollView contentContainerStyle={styles.modalScrollBody} showsVerticalScrollIndicator={false}>
            {error
              ? (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )
              : null}

            {/* Method Type Selector */}
            {!isEditing && (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.inputLabel}>SELECT METHOD TYPE</Text>
                <View style={styles.typeSelectorRow}>
                  <Pressable
                    style={[styles.typeCard, methodType === 'bank' && styles.typeCardActive]}
                    onPress={() => setMethodType('bank')}
                  >
                    <View style={[styles.typeIconBox, methodType === 'bank' && styles.typeIconBoxActive]}>
                      <Landmark color={methodType === 'bank' ? '#FFFFFF' : '#0284C7'} size={20} />
                    </View>
                    <Text style={[styles.typeCardTitle, methodType === 'bank' && { color: COLORS.teal }]}>
                      Bank Account
                    </Text>
                    <Text style={styles.typeCardSub}>NEFT / IMPS</Text>
                  </Pressable>

                  <Pressable
                    style={[styles.typeCard, methodType === 'upi' && styles.typeCardActive]}
                    onPress={() => setMethodType('upi')}
                  >
                    <View style={[styles.typeIconBox, methodType === 'upi' && styles.typeIconBoxActive]}>
                      <Smartphone color={methodType === 'upi' ? '#FFFFFF' : '#0D9488'} size={20} />
                    </View>
                    <Text style={[styles.typeCardTitle, methodType === 'upi' && { color: COLORS.teal }]}>
                      UPI & QR Code
                    </Text>
                    <Text style={styles.typeCardSub}>GPay / PhonePe</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {methodType === 'bank'
              ? (
                  <>
                    {/* Account Holder Name */}
                    <View style={styles.fieldGroup}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={styles.inputLabel}>ACCOUNT HOLDER NAME *</Text>
                        {defaultName && !accountHolderName
                          ? (
                              <Pressable onPress={() => setAccountHolderName(defaultName)}>
                                <Text style={{ fontSize: 11, color: COLORS.teal, fontWeight: '700' }}>
                                  Use (
                                  {defaultName}
                                  )
                                </Text>
                              </Pressable>
                            )
                          : null}
                      </View>
                      <View style={styles.inputWrap}>
                        <UserRound color={COLORS.muted} size={18} style={styles.inputIconLeft} />
                        <TextInput
                          style={styles.textInput}
                          placeholder="Full name as printed on passbook"
                          placeholderTextColor={COLORS.muted}
                          value={accountHolderName}
                          onChangeText={setAccountHolderName}
                        />
                      </View>
                    </View>

                    {/* Bank Name */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.inputLabel}>BANK NAME *</Text>
                      <View style={styles.inputWrap}>
                        <Landmark color={COLORS.muted} size={18} style={styles.inputIconLeft} />
                        <TextInput
                          style={styles.textInput}
                          placeholder="e.g. State Bank of India, HDFC Bank"
                          placeholderTextColor={COLORS.muted}
                          value={bankName}
                          onChangeText={setBankName}
                        />
                      </View>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        {POPULAR_BANKS.map(b => (
                          <Pressable
                            key={b}
                            style={[styles.chip, bankName === b && styles.chipActive]}
                            onPress={() => setBankName(b)}
                          >
                            <Text style={[styles.chipText, bankName === b && styles.chipTextActive]}>{b}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>

                    {/* Account Number with 4-digit grouping */}
                    <View style={styles.fieldGroup}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={styles.inputLabel}>BANK ACCOUNT NUMBER *</Text>
                        <Text style={{ fontSize: 11, color: COLORS.muted }}>Standard 4-digit groups</Text>
                      </View>
                      <View style={styles.inputWrap}>
                        <Wallet color={COLORS.muted} size={18} style={styles.inputIconLeft} />
                        <TextInput
                          style={[styles.textInput, styles.monospaceInput]}
                          placeholder="e.g. 5010 0234 5678 90"
                          placeholderTextColor={COLORS.muted}
                          keyboardType="number-pad"
                          secureTextEntry={!showAccountNum}
                          value={accountNumber}
                          onChangeText={t => setAccountNumber(formatAccountDigits(t))}
                        />
                        <Pressable style={styles.inputIconRight} onPress={() => setShowAccountNum(!showAccountNum)}>
                          {showAccountNum ? <EyeOff color={COLORS.muted} size={18} /> : <Eye color={COLORS.muted} size={18} />}
                        </Pressable>
                      </View>
                    </View>

                    {/* Confirm Account Number */}
                    <View style={styles.fieldGroup}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={styles.inputLabel}>CONFIRM ACCOUNT NUMBER *</Text>
                        {rawConfirm && isAccountMatch
                          ? (
                              <Text style={{ fontSize: 11, color: '#15803D', fontWeight: '700' }}>✓ Matches</Text>
                            )
                          : null}
                      </View>
                      <View style={[styles.inputWrap, !isAccountMatch && { borderColor: COLORS.danger }]}>
                        <Wallet color={COLORS.muted} size={18} style={styles.inputIconLeft} />
                        <TextInput
                          style={[styles.textInput, styles.monospaceInput]}
                          placeholder="Re-enter bank account number"
                          placeholderTextColor={COLORS.muted}
                          keyboardType="number-pad"
                          secureTextEntry={!showAccountNum}
                          value={confirmAccountNumber}
                          onChangeText={t => setConfirmAccountNumber(formatAccountDigits(t))}
                        />
                      </View>
                      {!isAccountMatch ? <Text style={styles.errorSub}>Account numbers do not match.</Text> : null}
                    </View>

                    {/* IFSC & Account Type */}
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={[styles.fieldGroup, { flex: 1 }]}>
                        <Text style={styles.inputLabel}>IFSC CODE *</Text>
                        <TextInput
                          style={[styles.textInput, { paddingLeft: 12, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontWeight: '700' }]}
                          placeholder="SBIN0001234"
                          placeholderTextColor={COLORS.muted}
                          autoCapitalize="characters"
                          maxLength={11}
                          value={ifscCode}
                          onChangeText={t => setIfscCode(t.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                        />
                      </View>

                      <View style={[styles.fieldGroup, { flex: 1 }]}>
                        <Text style={styles.inputLabel}>ACCOUNT TYPE</Text>
                        <View style={styles.accountTypeRow}>
                          <Pressable
                            style={[styles.accountTypeBtn, accountType === 'savings' && styles.accountTypeBtnActive]}
                            onPress={() => setAccountType('savings')}
                          >
                            <Text style={[styles.accountTypeText, accountType === 'savings' && styles.accountTypeTextActive]}>
                              Savings
                            </Text>
                          </Pressable>
                          <Pressable
                            style={[styles.accountTypeBtn, accountType === 'current' && styles.accountTypeBtnActive]}
                            onPress={() => setAccountType('current')}
                          >
                            <Text style={[styles.accountTypeText, accountType === 'current' && styles.accountTypeTextActive]}>
                              Current
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>

                    {/* Branch Name & City */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.inputLabel}>BRANCH NAME & CITY (OPTIONAL)</Text>
                      <TextInput
                        style={[styles.textInput, { paddingLeft: 12 }]}
                        placeholder="e.g. Boring Road Branch, Patna"
                        placeholderTextColor={COLORS.muted}
                        value={branchName}
                        onChangeText={setBranchName}
                      />
                    </View>
                  </>
                )
              : (
                  <>
                    {/* Beneficiary Name */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.inputLabel}>BENEFICIARY NAME (OPTIONAL)</Text>
                      <View style={styles.inputWrap}>
                        <UserRound color={COLORS.muted} size={18} style={styles.inputIconLeft} />
                        <TextInput
                          style={styles.textInput}
                          placeholder="Your full name"
                          placeholderTextColor={COLORS.muted}
                          value={accountHolderName}
                          onChangeText={setAccountHolderName}
                        />
                      </View>
                    </View>

                    {/* UPI ID */}
                    <View style={styles.fieldGroup}>
                      <Text style={styles.inputLabel}>UPI ID / VPA</Text>
                      <View style={styles.inputWrap}>
                        <Text style={styles.atPrefix}>@</Text>
                        <TextInput
                          style={[styles.textInput, { paddingLeft: 34 }]}
                          placeholder="yourname@okhdfcbank"
                          placeholderTextColor={COLORS.muted}
                          autoCapitalize="none"
                          value={upiId}
                          onChangeText={setUpiId}
                        />
                      </View>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        {UPI_SUFFIXES.map(sfx => (
                          <Pressable
                            key={sfx}
                            style={styles.chip}
                            onPress={() => {
                              const base = upiId.includes('@') ? upiId.split('@')[0] : upiId;
                              setUpiId(`${base}${sfx}`);
                            }}
                          >
                            <Text style={styles.chipText}>{sfx}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>

                    {/* QR Code Upload Dropzone */}
                    <View style={styles.fieldGroup}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={styles.inputLabel}>UPLOAD UPI QR CODE</Text>
                        <Text style={{ fontSize: 11, color: COLORS.muted }}>Optional if UPI ID given</Text>
                      </View>

                      {!qrCodeUrl
                        ? (
                            <Pressable
                              style={({ pressed }) => [styles.qrDropzoneBox, pressed && { opacity: 0.9 }]}
                              onPress={pickImage}
                            >
                              <View style={styles.qrBadgeCircle}>
                                <QrCode color={COLORS.teal} size={28} />
                              </View>
                              <Text style={styles.qrDropzoneTitle}>Upload UPI QR Code Screenshot</Text>
                              <Text style={styles.qrDropzoneSub}>
                                Screenshot from PhonePe, Google Pay, Paytm, or BHIM. Admin will scan to transfer funds.
                              </Text>
                              <View style={styles.chooseQrBtn}>
                                <Text style={styles.chooseQrText}>+ Choose QR Image from Gallery</Text>
                              </View>
                            </Pressable>
                          )
                        : (
                            <View style={styles.qrPreviewCard}>
                              <View style={styles.qrImageFrame}>
                                <Image source={{ uri: qrCodeUrl }} style={styles.qrThumbImg} resizeMode="contain" />
                              </View>
                              <View style={{ flex: 1, gap: 4 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                  <CheckCircle color="#15803D" size={14} />
                                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#15803D' }}>QR Code Attached</Text>
                                </View>
                                <Text style={{ fontSize: 11, color: COLORS.muted }} numberOfLines={1}>{qrFileName || 'UPI Scanner Image'}</Text>
                                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                                  <Pressable style={styles.qrActionPill} onPress={pickImage}>
                                    <Text style={styles.qrActionPillText}>Replace</Text>
                                  </Pressable>
                                  <Pressable
                                    style={[styles.qrActionPill, { borderColor: '#FCA5A5' }]}
                                    onPress={() => {
                                      setQrCodeUrl('');
                                      setQrFileName('');
                                    }}
                                  >
                                    <Text style={[styles.qrActionPillText, { color: COLORS.danger }]}>Remove</Text>
                                  </Pressable>
                                </View>
                              </View>
                            </View>
                          )}
                    </View>
                  </>
                )}

            {/* Set as Default Toggle */}
            <Pressable
              style={styles.defaultToggleRow}
              onPress={() => setIsPrimary(!isPrimary)}
            >
              <View style={[styles.checkboxBox, isPrimary && styles.checkboxBoxActive]}>
                {isPrimary ? <Check color="#FFFFFF" size={14} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.defaultToggleTitle}>Set as default payout destination</Text>
                <Text style={styles.defaultToggleSub}>Admin will disburse monthly tuition earnings to this method.</Text>
              </View>
            </Pressable>
          </ScrollView>

          {/* Modal Footer */}
          <View style={styles.modalFooter}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>{isEditing ? 'Save Changes' : 'Add Payout Method'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** View Method Inspection Modal */
function ViewDetailsModal({
  visible,
  method,
  isPrimary,
  onClose,
  onSetPrimary,
  onEdit,
}: {
  visible: boolean;
  method: PayoutMethod;
  isPrimary: boolean;
  onClose: () => void;
  onSetPrimary: () => void;
  onEdit: () => void;
}) {
  const formattedAccount = method.accountNumber ? formatAccountDigits(method.accountNumber) : '—';

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.modalContainer, { maxHeight: '80%' }]}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{method.type === 'bank' ? method.bankName || 'Bank Account' : 'UPI Details'}</Text>
              <Text style={styles.modalSubtitle}>Full payout account details verified for disbursal.</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Close color={COLORS.muted} size={22} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.modalScrollBody} showsVerticalScrollIndicator={false}>
            {/* Status Header Box */}
            <View style={styles.inspectHero}>
              <View style={[styles.avatarBox, method.type === 'bank' ? styles.avatarBank : styles.avatarUpi]}>
                {method.type === 'bank' ? <Landmark color="#0284C7" size={22} /> : <Smartphone color="#0D9488" size={22} />}
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.text }}>
                    {method.type === 'bank' ? method.bankName : 'UPI Destination'}
                  </Text>
                  {isPrimary ? <Badge label="Default Payout" tone="ok" /> : null}
                </View>
                <Text style={{ fontSize: 12, color: COLORS.muted, marginTop: 2 }}>
                  {method.type === 'bank' ? `${method.accountType === 'current' ? 'Current' : 'Savings'} Account` : 'Instant Transfer'}
                </Text>
              </View>
            </View>

            {/* Information Rows */}
            <View style={{ gap: 12, marginTop: 14 }}>
              <View style={styles.inspectRow}>
                <Text style={styles.inspectLabel}>Account Holder Name</Text>
                <Text style={styles.inspectVal}>{method.accountHolderName || '—'}</Text>
              </View>

              {method.type === 'bank'
                ? (
                    <>
                      <View style={styles.inspectRow}>
                        <Text style={styles.inspectLabel}>Account Number</Text>
                        <Text style={[styles.inspectVal, { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontSize: 15 }]}>
                          {formattedAccount}
                        </Text>
                      </View>

                      <View style={styles.inspectRow}>
                        <Text style={styles.inspectLabel}>IFSC Code</Text>
                        <Text style={[styles.inspectVal, { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }]}>
                          {method.ifscCode || '—'}
                        </Text>
                      </View>

                      {method.branchName
                        ? (
                            <View style={styles.inspectRow}>
                              <Text style={styles.inspectLabel}>Branch & City</Text>
                              <Text style={styles.inspectVal}>{method.branchName}</Text>
                            </View>
                          )
                        : null}
                    </>
                  )
                : (
                    <>
                      <View style={styles.inspectRow}>
                        <Text style={styles.inspectLabel}>UPI ID / VPA</Text>
                        <Text style={[styles.inspectVal, { color: COLORS.teal, fontWeight: '700' }]}>{method.upiId || '—'}</Text>
                      </View>

                      {method.qrCodeUrl
                        ? (
                            <View style={{ marginTop: 8, alignItems: 'center', backgroundColor: '#F8FAFC', padding: 14, borderRadius: 12 }}>
                              <Text style={{ fontSize: 12, color: COLORS.muted, marginBottom: 8 }}>Attached Scanner QR Code</Text>
                              <View style={{ width: 180, height: 180, backgroundColor: '#FFFFFF', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border }}>
                                <Image source={{ uri: method.qrCodeUrl }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                              </View>
                            </View>
                          )
                        : null}
                    </>
                  )}
            </View>
          </ScrollView>

          {/* Footer with Actions */}
          <View style={styles.modalFooter}>
            {!isPrimary && (
              <Pressable style={styles.cancelBtn} onPress={onSetPrimary}>
                <Text style={styles.cancelBtnText}>Set as Default</Text>
              </Pressable>
            )}
            <Pressable style={styles.saveBtn} onPress={onEdit}>
              <Text style={styles.saveBtnText}>Edit Details</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  summaryBanner: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: COLORS.muted,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  activePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
    marginLeft: 2,
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  summarySub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.muted,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 16,
    gap: 8,
  },
  emptyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 10,
  },
  emptyCtaText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  methodCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
  },
  methodCardPrimary: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBank: {
    backgroundColor: '#E0F2FE',
  },
  avatarUpi: {
    backgroundColor: '#CCFBF1',
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardSubtitle: {
    fontSize: 11.5,
    color: COLORS.muted,
    marginTop: 1,
  },
  defaultBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  defaultBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  setDefaultBtn: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  setDefaultText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.muted,
  },
  detailsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginTop: 12,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.muted,
    letterSpacing: 0.5,
  },
  accountNumberText: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: COLORS.text,
  },
  metaRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
  },
  detailVal: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 12,
    paddingTop: 10,
  },
  cardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  cardActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.muted,
  },
  addAnotherCard: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addAnotherIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  addAnotherTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  addAnotherSub: {
    fontSize: 11.5,
    color: COLORS.muted,
  },
  trustCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
  },
  trustTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  trustSub: {
    fontSize: 11.5,
    color: COLORS.muted,
    lineHeight: 16,
    marginTop: 1,
  },

  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '88%',
    paddingTop: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  modalSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  modalScrollBody: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 14,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  typeCard: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
  },
  typeCardActive: {
    borderColor: COLORS.teal,
    backgroundColor: '#F0FDFA',
  },
  typeIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  typeIconBoxActive: {
    backgroundColor: COLORS.teal,
  },
  typeCardTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  typeCardSub: {
    fontSize: 10.5,
    color: COLORS.muted,
  },
  fieldGroup: {
    gap: 5,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.muted,
    letterSpacing: 0.5,
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    height: 44,
  },
  inputIconLeft: {
    position: 'absolute',
    left: 12,
    zIndex: 2,
  },
  inputIconRight: {
    position: 'absolute',
    right: 12,
    padding: 4,
    zIndex: 2,
  },
  atPrefix: {
    position: 'absolute',
    left: 14,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.muted,
    zIndex: 2,
  },
  textInput: {
    height: 44,
    paddingLeft: 38,
    paddingRight: 38,
    fontSize: 14,
    color: COLORS.text,
  },
  monospaceInput: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    letterSpacing: 1,
    fontWeight: '600',
  },
  chipRow: {
    gap: 6,
    paddingVertical: 6,
  },
  chip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },
  chipText: {
    fontSize: 11.5,
    color: COLORS.text,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  accountTypeRow: {
    flexDirection: 'row',
    height: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    overflow: 'hidden',
  },
  accountTypeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  accountTypeBtnActive: {
    backgroundColor: COLORS.teal,
  },
  accountTypeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.muted,
  },
  accountTypeTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  qrDropzoneBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.teal,
    backgroundColor: '#F0FDFA',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  qrBadgeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  qrDropzoneTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  qrDropzoneSub: {
    fontSize: 11.5,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 16,
  },
  chooseQrBtn: {
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  chooseQrText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.teal,
  },
  qrPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
  },
  qrImageFrame: {
    width: 80,
    height: 80,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    padding: 4,
  },
  qrThumbImg: {
    width: '100%',
    height: '100%',
  },
  qrActionPill: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  qrActionPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.text,
  },
  defaultToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    marginTop: 6,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxActive: {
    borderColor: COLORS.teal,
    backgroundColor: COLORS.teal,
  },
  defaultToggleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  defaultToggleSub: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 1,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.teal,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  errorSub: {
    color: COLORS.danger,
    fontSize: 11,
    marginTop: 2,
  },

  // Inspection modal
  inspectHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
  },
  inspectRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
    gap: 2,
  },
  inspectLabel: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: '600',
  },
  inspectVal: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
});
