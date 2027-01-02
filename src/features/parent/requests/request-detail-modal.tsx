import type { DemoRequestItem } from '../map/api';
import * as React from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';

import { Phone } from '@/components/ui/icons';
import { confirmDemoLabel, sendDemoLabel } from '../map/api';

function callTeacherPhone(phone?: string) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (!digits) {
    showMessage({ message: 'Teacher phone number is not available yet.', type: 'warning' });
    return;
  }
  void Linking.openURL(`tel:${digits}`).catch(() => {
    showMessage({ message: 'Could not open phone dialer.', type: 'danger' });
  });
}

function statusSummary(item: DemoRequestItem) {
  const isIncoming = item.initiatedBy === 'teacher';
  if (item.bookingStatus === 'confirmed')
    return { label: 'TUITION CONFIRMED', bg: '#DCFCE7', color: '#15803D', desc: 'Your tutor is confirmed. Manage classes in My Tutor.' };
  if (item.bookingStatus === 'parent_booked')
    return { label: 'BOOKING PENDING', bg: '#DBEAFE', color: '#1D4ED8', desc: 'Waiting for teacher to confirm your final booking.' };
  if (item.status === 'accepted')
    return { label: 'DEMO ACCEPTED', bg: '#CCFBF1', color: '#0F766E', desc: 'Phone number unlocked! Call & book when ready.' };
  if (item.status === 'cancelled')
    return { label: 'CANCELLED', bg: '#F1F5F9', color: '#475569', desc: 'This request was cancelled. You can re-send it anytime.' };
  if (item.status === 'declined')
    return { label: 'DECLINED', bg: '#FEE2E2', color: '#B91C1C', desc: isIncoming ? 'You declined this teacher request.' : 'Teacher declined this request.' };
  if (isIncoming)
    return { label: 'TEACHER REQUEST', bg: '#EEF2FF', color: '#4338CA', desc: 'This teacher wants to teach your child. Your phone stays hidden until you accept.' };
  return { label: 'PENDING', bg: '#FEF3C7', color: '#B45309', desc: 'Waiting for teacher to respond to your demo request.' };
}

function RequestDetailActions({
  item,
  busy,
  hasTeacherObj,
  teacherMobile,
  onViewProfile,
  onAccept,
  onDecline,
  onBook,
  onConfirmFee,
  onCancel,
  onReRequest,
  onOpenTutor,
}: {
  item: DemoRequestItem;
  busy: boolean;
  hasTeacherObj: boolean;
  teacherMobile?: string;
  onViewProfile: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onBook: () => void;
  onConfirmFee?: () => void;
  onCancel: () => void;
  onReRequest: () => void;
  onOpenTutor: () => void;
}) {
  const isIncomingPending = item.initiatedBy === 'teacher' && item.status === 'pending';
  const canCancel = !isIncomingPending && (item.status === 'pending' || (item.status === 'accepted' && item.bookingStatus !== 'confirmed'));
  const canReRequest = item.status === 'cancelled' || (item.initiatedBy !== 'teacher' && item.status === 'declined');

  return (
    <View style={styles.actionsCol}>
      {hasTeacherObj
        ? (
            <Pressable style={styles.profileBtn} onPress={onViewProfile}>
              <Text style={styles.profileBtnText}>View Teacher Profile →</Text>
            </Pressable>
          )
        : null}

      {isIncomingPending && onAccept && onDecline
        ? (
            <>
              <Pressable style={[styles.callBtn, busy && styles.disabled]} disabled={busy} onPress={onAccept}>
                <Text style={styles.callBtnText}>
                  {busy ? 'Updating...' : confirmDemoLabel(item.demoDays ?? (typeof item.teacher === 'object' ? item.teacher?.demoDays : null))}
                </Text>
              </Pressable>
              <Pressable style={[styles.cancelBtn, busy && styles.disabled]} disabled={busy} onPress={onDecline}>
                <Text style={styles.cancelBtnText}>Decline</Text>
              </Pressable>
            </>
          )
        : null}

      {item.status === 'accepted' && teacherMobile
        ? (
            <Pressable style={styles.callBtn} onPress={() => callTeacherPhone(teacherMobile)}>
              <Phone size={14} color="#FFFFFF" />
              <Text style={styles.callBtnText}>{`Call Teacher (${teacherMobile})`}</Text>
            </Pressable>
          )
        : null}

      {item.status === 'accepted' && (item.bookingStatus || 'none') === 'none'
        ? (
            <Pressable style={[styles.bookBtn, busy && styles.disabled]} disabled={busy} onPress={onBook}>
              <Text style={styles.bookBtnText}>{busy ? 'Booking...' : 'Book Teacher'}</Text>
            </Pressable>
          )
        : null}

      {item.bookingStatus === 'confirmed' && item.agreedMonthlyFee && !item.parentFeeConfirmed && onConfirmFee
        ? (
            <Pressable style={[styles.callBtn, busy && styles.disabled]} disabled={busy} onPress={onConfirmFee}>
              <Text style={styles.callBtnText}>{busy ? 'Confirming...' : `Confirm Deal Fee (₹${item.agreedMonthlyFee.toLocaleString('en-IN')}/mo)`}</Text>
            </Pressable>
          )
        : null}

      {item.bookingStatus === 'confirmed'
        ? (
            <Pressable style={styles.tutorBtn} onPress={onOpenTutor}>
              <Text style={styles.tutorBtnText}>Open My Tutor</Text>
            </Pressable>
          )
        : null}

      {canCancel
        ? (
            <Pressable style={[styles.cancelBtn, busy && styles.disabled]} disabled={busy} onPress={onCancel}>
              <Text style={styles.cancelBtnText}>{busy ? 'Updating...' : 'Cancel Request'}</Text>
            </Pressable>
          )
        : null}

      {canReRequest
        ? (
            <Pressable style={[styles.reReqBtn, busy && styles.disabled]} disabled={busy} onPress={onReRequest}>
              <Text style={styles.reReqBtnText}>
                {busy ? 'Sending...' : sendDemoLabel(item.demoDays ?? (typeof item.teacher === 'object' ? item.teacher?.demoDays : null))}
              </Text>
            </Pressable>
          )
        : null}
    </View>
  );
}

function RequestMetaCard({ item, teacherObj, sentDate }: { item: DemoRequestItem; teacherObj: any; sentDate: string }) {
  const baseText = item.suggestedMonthlyFee
    ? `₹${item.suggestedMonthlyFee.toLocaleString('en-IN')}/mo${item.saasAddonFee ? ` (incl. ₹${item.saasAddonFee} Smart Tracking)` : ''}`
    : (teacherObj?.expectedMonthlyFee || 'As per class & board');

  return (
    <View style={styles.metaCard}>
      <View style={styles.metaRow}>
        <Text style={styles.metaKey}>Preferred Slot</Text>
        <Text style={styles.metaVal}>{item.preferredSlot || 'Flexible'}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaKey}>Requested On</Text>
        <Text style={styles.metaVal}>{sentDate}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaKey}>Teacher Base Fee</Text>
        <Text style={styles.metaVal}>{baseText}</Text>
      </View>
      {item.agreedMonthlyFee
        ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Final Deal Fee</Text>
              <Text style={[styles.metaVal, { color: '#0F766E' }]}>
                {`₹${item.agreedMonthlyFee.toLocaleString('en-IN')}/mo${item.parentFeeConfirmed ? ' ✓ Confirmed' : ' (Pending Confirm)'}`}
              </Text>
            </View>
          )
        : null}
      {item.initiatedBy === 'teacher' && item.teacherNote
        ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Teacher Note</Text>
              <Text style={[styles.metaVal, { flex: 1, textAlign: 'right' }]}>{item.teacherNote}</Text>
            </View>
          )
        : null}
    </View>
  );
}

export function RequestDetailModal({
  item,
  busy,
  onClose,
  onViewProfile,
  onAccept,
  onDecline,
  onBook,
  onConfirmFee,
  onCancel,
  onReRequest,
  onOpenTutor,
}: {
  item: DemoRequestItem | null;
  busy: boolean;
  onClose: () => void;
  onViewProfile: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onBook: () => void;
  onConfirmFee?: () => void;
  onCancel: () => void;
  onReRequest: () => void;
  onOpenTutor: () => void;
}) {
  if (!item)
    return null;

  const teacherObj = typeof item.teacher === 'object' && item.teacher ? item.teacher : null;
  const teacherName = teacherObj?.name || `Teacher #${item.teacher}`;
  const info = statusSummary(item);
  const sentDate = item.createdAt
    ? new Date(item.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Recently';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={e => e.stopPropagation()}>
          <View style={styles.topRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{teacherName.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.flexOne}>
              <Text style={styles.name} numberOfLines={1}>{teacherName}</Text>
              <Text style={styles.sub} numberOfLines={1}>
                {[teacherObj?.primarySubject || 'All Subjects', teacherObj?.locality].filter(Boolean).join(' • ')}
              </Text>
            </View>
            <Pressable style={styles.closeX} onPress={onClose} hitSlop={8}>
              <Text style={styles.closeXText}>✕</Text>
            </Pressable>
          </View>

          <View style={[styles.statusBox, { backgroundColor: info.bg }]}>
            <Text style={[styles.statusLabel, { color: info.color }]}>{info.label}</Text>
            <Text style={[styles.statusDesc, { color: info.color }]}>{info.desc}</Text>
          </View>

          <RequestMetaCard item={item} teacherObj={teacherObj} sentDate={sentDate} />

          <RequestDetailActions
            item={item}
            busy={busy}
            hasTeacherObj={Boolean(teacherObj)}
            teacherMobile={teacherObj?.mobile}
            onViewProfile={onViewProfile}
            onAccept={onAccept}
            onDecline={onDecline}
            onBook={onBook}
            onConfirmFee={onConfirmFee}
            onCancel={onCancel}
            onReRequest={onReRequest}
            onOpenTutor={onOpenTutor}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flexOne: { flex: 1 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  name: { fontSize: 16.5, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeX: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeXText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  statusBox: { borderRadius: 12, padding: 11, gap: 3 },
  statusLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  statusDesc: { fontSize: 12, fontWeight: '600', lineHeight: 17 },
  metaCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  metaKey: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  metaVal: { fontSize: 12, color: '#0F172A', fontWeight: '700' },
  actionsCol: { gap: 8 },
  profileBtn: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  profileBtnText: { color: '#0F766E', fontSize: 13, fontWeight: '800' },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    borderRadius: 11,
    paddingVertical: 11,
  },
  callBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  bookBtn: {
    backgroundColor: '#101D36',
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  bookBtnText: { color: '#35D0BA', fontSize: 13, fontWeight: '800' },
  tutorBtn: {
    backgroundColor: '#DCFCE7',
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  tutorBtnText: { color: '#15803D', fontSize: 13, fontWeight: '800' },
  cancelBtn: {
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#DC2626', fontSize: 12.5, fontWeight: '800' },
  reReqBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  reReqBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  disabled: { opacity: 0.6 },
});
