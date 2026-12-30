import type { DemoRequestItem } from '../map/api';
import { useFocusEffect, useRouter } from 'expo-router';
import * as React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRight, Phone } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { useRequestBadgeStore } from '@/features/notifications/request-badge-store';
import { getErrorMessage } from '@/lib/api/client';
import { bookTeacherRequest, fetchParentDemoRequests, toMapTeacherFromRequest, updateParentDemoRequest } from '../map/api';
import { RequestDetailModal } from './request-detail-modal';
import { DeclineReasonModal, RequestProgressStrip } from './request-progress-strip';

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

function AcceptedActions({
  teacherMobile,
  booking,
  agreedMonthlyFee,
  parentFeeConfirmed,
  busy,
  onBook,
  onConfirmFee,
  onOpenTutor,
}: {
  teacherMobile?: string;
  booking: string;
  agreedMonthlyFee?: number | null;
  parentFeeConfirmed?: boolean;
  busy: boolean;
  onBook: () => void;
  onConfirmFee: () => void;
  onOpenTutor: () => void;
}) {
  return (
    <View style={styles.actionsWrap}>
      {teacherMobile
        ? (
            <Pressable style={styles.callBtn} onPress={() => callTeacherPhone(teacherMobile)}>
              <Phone size={14} color="#FFFFFF" />
              <Text style={styles.callBtnText}>{`Call (${teacherMobile})`}</Text>
            </Pressable>
          )
        : null}
      {booking === 'none'
        ? (
            <Pressable style={[styles.bookBtn, busy && styles.btnDisabled]} disabled={busy} onPress={onBook}>
              <Text style={styles.bookBtnText}>{busy ? 'Booking...' : 'Book Teacher'}</Text>
            </Pressable>
          )
        : booking === 'parent_booked'
          ? (
              <View style={styles.waitingPill}>
                <Text style={styles.waitingText}>Waiting for Teacher Confirmation</Text>
              </View>
            )
          : booking === 'confirmed'
            ? (
                <>
                  {agreedMonthlyFee && !parentFeeConfirmed
                    ? (
                        <Pressable style={[styles.acceptBtn, busy && styles.btnDisabled]} disabled={busy} onPress={onConfirmFee}>
                          <Text style={styles.acceptBtnText}>
                            {busy ? 'Confirming...' : `Confirm Deal Fee (₹${agreedMonthlyFee.toLocaleString('en-IN')}/mo)`}
                          </Text>
                        </Pressable>
                      )
                    : null}
                  <Pressable style={styles.confirmedPill} onPress={onOpenTutor}>
                    <Text style={styles.confirmedText}>
                      {agreedMonthlyFee
                        ? `Confirmed • ₹${agreedMonthlyFee.toLocaleString('en-IN')}/mo${parentFeeConfirmed ? ' ✓' : ''}`
                        : 'Tuition Confirmed ✓ • Open My Tutor'}
                    </Text>
                  </Pressable>
                </>
              )
            : (
                <View style={styles.declinedBookingPill}>
                  <Text style={styles.declinedBookingText}>Booking Declined by Teacher</Text>
                </View>
              )}
    </View>
  );
}

function RequestCard({
  item,
  busy,
  onPress,
  onAccept,
  onDecline,
  onBook,
  onConfirmFee,
  onOpenTutor,
}: {
  item: DemoRequestItem;
  busy: boolean;
  onPress: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onBook: () => void;
  onConfirmFee: () => void;
  onOpenTutor: () => void;
}) {
  const teacherObj = typeof item.teacher === 'object' && item.teacher ? item.teacher : null;
  const teacherName = teacherObj?.name || `Teacher #${item.teacher}`;
  const isIncoming = item.initiatedBy === 'teacher';
  const isPending = item.status === 'pending';
  const isAccepted = item.status === 'accepted';
  const isDeclined = item.status === 'declined' || item.status === 'cancelled';

  return (
    <Pressable style={[styles.card, isIncoming && isPending && styles.incomingCard]} onPress={onPress}>
      <View style={styles.cardTopRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{teacherName.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{teacherName}</Text>
          <Text style={styles.slot} numberOfLines={1}>
            {[teacherObj?.primarySubject, item.preferredSlot || 'Flexible timing'].filter(Boolean).join(' • ')}
          </Text>
          {isIncoming ? <Text style={styles.incomingLabel}>Wants to teach your child</Text> : null}
        </View>
        <View style={[styles.badge, isAccepted && styles.badgeAccepted, isDeclined && styles.badgeDeclined]}>
          <Text style={[styles.badgeText, isAccepted && styles.badgeTextAccepted, isDeclined && styles.badgeTextDeclined]}>
            {item.status.toUpperCase()}
          </Text>
        </View>
        <ChevronRight size={16} color="#94A3B8" />
      </View>
      {isIncoming && item.teacherNote ? <Text style={styles.teacherNote} numberOfLines={2}>{`"${item.teacherNote}"`}</Text> : null}
      <RequestProgressStrip item={item} />
      {isIncoming && isPending
        ? (
            <View style={styles.incomingActions}>
              <Pressable style={[styles.acceptBtn, busy && styles.btnDisabled]} disabled={busy} onPress={onAccept}>
                <Text style={styles.acceptBtnText}>{busy ? 'Updating...' : 'Accept Teacher'}</Text>
              </Pressable>
              <Pressable style={[styles.declineBtn, busy && styles.btnDisabled]} disabled={busy} onPress={onDecline}>
                <Text style={styles.declineBtnText}>Decline</Text>
              </Pressable>
            </View>
          )
        : null}
      {isAccepted
        ? <AcceptedActions teacherMobile={teacherObj?.mobile} booking={item.bookingStatus || 'none'} agreedMonthlyFee={item.agreedMonthlyFee} parentFeeConfirmed={item.parentFeeConfirmed} busy={busy} onBook={onBook} onConfirmFee={onConfirmFee} onOpenTutor={onOpenTutor} />
        : null}
    </Pressable>
  );
}

function FilterPills({
  items,
  filter,
  onSelect,
}: {
  items: DemoRequestItem[];
  filter: 'all' | 'incoming' | 'sent' | 'accepted';
  onSelect: (key: 'all' | 'incoming' | 'sent' | 'accepted') => void;
}) {
  const options: Array<{ key: 'all' | 'incoming' | 'sent' | 'accepted'; label: string; count: number }> = [
    { key: 'all', label: 'All', count: items.length },
    { key: 'incoming', label: 'From Teachers', count: items.filter(i => i.initiatedBy === 'teacher').length },
    { key: 'sent', label: 'Sent', count: items.filter(i => i.initiatedBy !== 'teacher').length },
    { key: 'accepted', label: 'Accepted', count: items.filter(i => i.status === 'accepted').length },
  ];

  return (
    <View style={styles.filterRow}>
      {options.map((opt) => {
        const active = filter === opt.key;
        return (
          <Pressable
            key={opt.key}
            style={[styles.filterPill, active && styles.filterPillActive]}
            onPress={() => onSelect(opt.key)}
          >
            <Text style={[styles.filterText, active && styles.filterTextActive]}>
              {`${opt.label} (${opt.count})`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function EmptyRequestsCard({ onBrowse }: { onBrowse: () => void }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>No Requests Here Yet</Text>
      <Text style={styles.emptySub}>
        Explore verified nearby teachers on Tutor Match, or wait for nearby teachers to send you a teaching request.
      </Text>
      <Pressable style={styles.ctaBtn} onPress={onBrowse}>
        <Text style={styles.ctaText}>Browse Tutor Match</Text>
      </Pressable>
    </View>
  );
}

function RequestsModals({
  selectedItem,
  declineTargetId,
  busyId,
  onClearSelected,
  onClearDecline,
  onOpenProfile,
  onRun,
  onSetDecline,
  onOpenTutor,
}: {
  selectedItem: DemoRequestItem | null;
  declineTargetId: number | null;
  busyId: number | null;
  onClearSelected: () => void;
  onClearDecline: () => void;
  onOpenProfile: (item: DemoRequestItem | null) => void;
  onRun: (id: number, fn: () => Promise<{ message: string }>) => void;
  onSetDecline: (id: number) => void;
  onOpenTutor: () => void;
}) {
  return (
    <>
      <RequestDetailModal
        item={selectedItem}
        busy={selectedItem ? busyId === selectedItem.id : false}
        onClose={onClearSelected}
        onViewProfile={() => onOpenProfile(selectedItem)}
        onAccept={() => selectedItem && onRun(selectedItem.id, () => updateParentDemoRequest(selectedItem.id, 'accept'))}
        onDecline={() => {
          if (selectedItem) {
            onSetDecline(selectedItem.id);
            onClearSelected();
          }
        }}
        onBook={() => selectedItem && onRun(selectedItem.id, () => bookTeacherRequest(selectedItem.id))}
        onConfirmFee={() => selectedItem && onRun(selectedItem.id, () => updateParentDemoRequest(selectedItem.id, 'confirm_fee'))}
        onCancel={() => selectedItem && onRun(selectedItem.id, () => updateParentDemoRequest(selectedItem.id, 'cancel'))}
        onReRequest={() => selectedItem && onRun(selectedItem.id, () => updateParentDemoRequest(selectedItem.id, 're_request'))}
        onOpenTutor={onOpenTutor}
      />
      <DeclineReasonModal
        visible={declineTargetId !== null}
        busy={declineTargetId !== null && busyId === declineTargetId}
        onClose={onClearDecline}
        onSelect={(reason) => {
          if (declineTargetId === null)
            return;
          onClearDecline();
          onRun(declineTargetId, () => updateParentDemoRequest(declineTargetId, 'decline', reason));
        }}
      />
    </>
  );
}

export function ParentRequestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = React.useState<DemoRequestItem[]>([]);
  const [filter, setFilter] = React.useState<'all' | 'incoming' | 'sent' | 'accepted'>('all');
  const [busyId, setBusyId] = React.useState<number | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [selectedItem, setSelectedItem] = React.useState<DemoRequestItem | null>(null);
  const [declineTargetId, setDeclineTargetId] = React.useState<number | null>(null);

  const syncParentRequests = useRequestBadgeStore(s => s.syncParentRequests);
  const markParentRequestSeen = useRequestBadgeStore(s => s.markParentRequestSeen);

  const load = React.useCallback(async () => {
    try {
      const list = await fetchParentDemoRequests();
      const safeList = list ?? [];
      setItems(safeList);
      syncParentRequests(safeList);
    }
    catch {
      setItems([]);
    }
  }, []);

  const runRequestAction = async (requestId: number, fn: () => Promise<{ message: string }>) => {
    setBusyId(requestId);
    try {
      const res = await fn();
      showMessage({ message: res.message, type: 'success' });
      setSelectedItem(null);
      await load();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setBusyId(null);
    }
  };

  const openTeacherProfile = (item: DemoRequestItem | null) => {
    const target = item ? toMapTeacherFromRequest(item) : null;
    setSelectedItem(null);
    if (target) {
      router.push({
        pathname: '/parent-teacher/[id]',
        params: { id: String(target.id), teacherJson: JSON.stringify(target) },
      });
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load]),
  );

  const openItems = React.useMemo(
    () => items.filter(i => !(i.bookingStatus === 'confirmed' && i.parentFeeConfirmed)),
    [items],
  );
  const filtered = openItems.filter(i => filter === 'incoming' ? i.initiatedBy === 'teacher' : filter === 'sent' ? i.initiatedBy !== 'teacher' : filter === 'accepted' ? i.status === 'accepted' : true);

  return (
    <Screen
      title="Requests"
      subtitle="Teachers who want to teach & requests you sent"
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }}
      bottomInset={insets.bottom + 70}
    >
      <FilterPills items={openItems} filter={filter} onSelect={setFilter} />

      {filtered.length === 0
        ? <EmptyRequestsCard onBrowse={() => router.replace('/parent')} />
        : (
            <View style={styles.list}>
              {filtered.map(item => (
                <RequestCard
                  key={item.id}
                  item={item}
                  busy={busyId === item.id}
                  onPress={() => {
                    markParentRequestSeen(item.id);
                    setSelectedItem(item);
                  }}
                  onAccept={() => void runRequestAction(item.id, () => updateParentDemoRequest(item.id, 'accept'))}
                  onDecline={() => setDeclineTargetId(item.id)}
                  onBook={() => void runRequestAction(item.id, () => bookTeacherRequest(item.id))}
                  onConfirmFee={() => void runRequestAction(item.id, () => updateParentDemoRequest(item.id, 'confirm_fee'))}
                  onOpenTutor={() => router.push('/parent/tutor')}
                />
              ))}
            </View>
          )}
      <RequestsModals
        selectedItem={selectedItem}
        declineTargetId={declineTargetId}
        busyId={busyId}
        onClearSelected={() => setSelectedItem(null)}
        onClearDecline={() => setDeclineTargetId(null)}
        onOpenProfile={openTeacherProfile}
        onRun={(id, fn) => void runRequestAction(id, fn)}
        onSetDecline={setDeclineTargetId}
        onOpenTutor={() => {
          setSelectedItem(null);
          router.push('/parent/tutor');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  list: { gap: 10 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  incomingCard: {
    borderColor: '#C7D2FE',
    backgroundColor: '#FAFBFF',
  },
  incomingLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4338CA',
    marginTop: 2,
  },
  teacherNote: {
    fontSize: 12,
    color: '#334155',
    fontStyle: 'italic',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  incomingActions: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptBtn: {
    flex: 1,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  acceptBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  declineBtn: {
    paddingHorizontal: 16,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  declineBtnText: { color: '#B91C1C', fontSize: 13, fontWeight: '800' },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionsWrap: { gap: 8 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 10,
  },
  callBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  bookBtn: {
    backgroundColor: '#101D36',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  bookBtnText: { color: '#35D0BA', fontSize: 13, fontWeight: '800' },
  btnDisabled: { opacity: 0.6 },
  waitingPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  waitingText: { color: '#B45309', fontSize: 12.5, fontWeight: '800' },
  confirmedPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  confirmedText: { color: '#15803D', fontSize: 12.5, fontWeight: '800' },
  declinedBookingPill: {
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  declinedBookingText: { color: '#B91C1C', fontSize: 12.5, fontWeight: '700' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  name: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  slot: { fontSize: 12.5, color: '#64748B', marginTop: 2 },
  badge: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeAccepted: { backgroundColor: '#CCFBF1' },
  badgeDeclined: { backgroundColor: '#FEE2E2' },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#B45309' },
  badgeTextAccepted: { color: '#0F766E' },
  badgeTextDeclined: { color: '#B91C1C' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19 },
  ctaBtn: {
    marginTop: 6,
    backgroundColor: '#0D9488',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  ctaText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
