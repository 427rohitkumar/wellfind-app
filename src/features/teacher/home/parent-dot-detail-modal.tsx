import type { ParentPopulationPin } from '../onboarding/api';
import * as React from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Circle, Path } from 'react-native-svg';

import { Clock } from '@/components/ui/icons';
import { getErrorMessage } from '@/lib/api/client';
import { formatDistance } from '@/lib/format-distance';
import { sendTeacherDemoRequest } from '../onboarding/api';

function PinIcon() {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21s-6-5.7-6-10.5a6 6 0 1112 0C18 15.3 12 21 12 21z" stroke="#64748B" strokeWidth={2} />
      <Circle cx={12} cy={10.5} r={2} fill="#64748B" />
    </Svg>
  );
}

function formatTimeAgo(isoDate?: string | null): string | null {
  if (!isoDate)
    return null;
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts))
    return null;
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60)
    return mins <= 1 ? 'Just now' : `${mins} mins ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days < 7)
    return days === 1 ? '1 day ago' : `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (days < 30)
    return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
  const months = Math.floor(days / 30);
  if (days < 365)
    return months === 1 ? '1 month ago' : `${months} months ago`;
  const years = Math.floor(days / 365);
  return years === 1 ? '1 year ago' : `${years} years ago`;
}

function getStatusMeta(dotColor: ParentPopulationPin['dotColor'], assignedAt?: string | null) {
  if (dotColor === 'red') {
    const ago = formatTimeAgo(assignedAt);
    return {
      label: ago ? `Teacher Assigned • ${ago}` : 'Teacher Assigned',
      dot: '#DC2626',
      bg: '#FEE2E2',
      text: '#B91C1C',
    };
  }
  if (dotColor === 'orange')
    return { label: 'Unmatched • Still Looking', dot: '#F97316', bg: '#FFEDD5', text: '#C2410C' };
  return { label: 'Free & Actively Looking', dot: '#16A34A', bg: '#DCFCE7', text: '#15803D' };
}

const INTRO_TEMPLATES = [
  '5 yrs exp, CBSE Maths',
  'Free demo today evening',
  'Strong board exam focus',
] as const;

function ParentDotRequestAction({
  pin,
  onClose,
  onRequestSent,
}: {
  pin: ParentPopulationPin;
  onClose: () => void;
  onRequestSent?: () => void;
}) {
  const [note, setNote] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const existing = pin.existingRequest;
  const canSend = pin.dotColor !== 'red' && pin.canRequest !== false && !existing;

  const handleSend = async () => {
    setSending(true);
    try {
      const res = await sendTeacherDemoRequest({
        requirementId: pin.id,
        preferredSlot: pin.preferredTiming || undefined,
        teacherNote: note.trim() || undefined,
      });
      showMessage({ message: res.message, type: 'success' });
      onRequestSent?.();
      onClose();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSending(false);
    }
  };

  if (existing?.status === 'pending') {
    return (
      <View style={styles.pendingBanner}>
        <Text style={styles.pendingBannerText}>
          {existing.initiatedBy === 'teacher'
            ? 'Request Sent • Waiting for acceptance'
            : 'Demo Requested • Open Requests to reply'}
        </Text>
      </View>
    );
  }
  if (existing?.status === 'accepted') {
    return (
      <View style={styles.acceptedBanner}>
        <Text style={styles.acceptedBannerText}>
          Accepted! Open Requests to view phone &amp; call.
        </Text>
      </View>
    );
  }
  if (existing?.status === 'declined') {
    return (
      <View style={styles.declinedBanner}>
        <Text style={styles.declinedBannerText}>
          Request was declined.
        </Text>
      </View>
    );
  }
  if (pin.dotColor !== 'red' && pin.canRequest === false) {
    return (
      <View style={styles.deskBanner}>
        <Text style={styles.deskBannerTitle}>Enquiry via Wellfind Desk</Text>
        <Text style={styles.deskBannerSub}>
          Parent has not linked an app account yet. Direct request unlocks once they sign in.
        </Text>
      </View>
    );
  }
  if (!canSend)
    return null;

  return (
    <View style={styles.sendBlock}>
      <TextInput
        style={styles.noteInput}
        placeholder="Short intro note (optional, e.g. 5 yrs exp in CBSE Maths)"
        placeholderTextColor="#94A3B8"
        value={note}
        onChangeText={setNote}
        maxLength={240}
        multiline
      />
      <View style={styles.templateRow}>
        {INTRO_TEMPLATES.map(tpl => (
          <Pressable
            key={tpl}
            style={[styles.tplChip, note === tpl && styles.tplChipActive]}
            onPress={() => setNote(tpl)}
          >
            <Text style={[styles.tplText, note === tpl && styles.tplTextActive]}>{tpl}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        style={[styles.sendBtn, sending && styles.sendBtnDisabled]}
        disabled={sending}
        onPress={() => void handleSend()}
      >
        <Text style={styles.sendBtnText}>
          {sending ? 'Sending Request...' : 'Send Teaching Request'}
        </Text>
      </Pressable>
    </View>
  );
}

export function ParentDotDetailModal({
  pin,
  onClose,
  onRequestSent,
}: {
  pin: ParentPopulationPin | null;
  onClose: () => void;
  onRequestSent?: () => void;
}) {
  if (!pin)
    return null;

  const status = getStatusMeta(pin.dotColor, pin.assignedAt);
  const subjects = (pin.subjects || 'All Subjects')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topHeader}>
            <View style={[styles.statusPill, { backgroundColor: status.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: status.dot }]} />
              <Text style={[styles.statusText, { color: status.text }]}>{status.label}</Text>
            </View>
            <Text style={styles.title}>Student Requirement</Text>
            <View style={styles.locRow}>
              <PinIcon />
              <Text style={styles.locText}>
                {`${pin.locality || 'Nearby'} • ${formatDistance(pin.distanceKm)} away`}
              </Text>
            </View>
          </View>

          <View style={styles.gridRow}>
            <View style={styles.infoBox}>
              <Text style={styles.boxLabel}>CLASS &amp; BOARD</Text>
              <Text style={styles.boxValue} numberOfLines={2}>
                {`${pin.studentClass || '—'}${pin.board ? ` • ${pin.board}` : ''}`}
              </Text>
            </View>
            <View style={[styles.infoBox, styles.budgetBox]}>
              <Text style={styles.boxLabel}>MONTHLY BUDGET</Text>
              <Text style={styles.budgetValue} numberOfLines={2}>
                {pin.budgetRange || 'Flexible'}
              </Text>
            </View>
          </View>

          <View style={styles.timingRow}>
            <Clock size={14} color="#0D9488" />
            <Text style={styles.timingLabel}>Preferred Timing:</Text>
            <Text style={styles.timingVal}>{pin.preferredTiming || 'Flexible'}</Text>
          </View>

          <View style={styles.subjectsBlock}>
            <Text style={styles.boxLabel}>SUBJECTS NEEDED</Text>
            <View style={styles.chipsWrap}>
              {subjects.map(subj => (
                <View key={subj} style={styles.chip}>
                  <Text style={styles.chipText}>{subj}</Text>
                </View>
              ))}
            </View>
          </View>

          <ParentDotRequestAction key={pin.id} pin={pin} onClose={onClose} onRequestSent={onRequestSent} />

          <Text style={styles.privacyNote}>
            Parent name &amp; phone number stay hidden until the parent accepts your request.
          </Text>

          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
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
  topHeader: { gap: 5 },
  statusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: { width: 7, height: 7, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '800' },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 12.5, fontWeight: '600', color: '#64748B' },
  gridRow: { flexDirection: 'row', gap: 10 },
  infoBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    gap: 4,
  },
  budgetBox: { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' },
  boxLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: '#64748B' },
  boxValue: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  budgetValue: { fontSize: 13, fontWeight: '800', color: '#0F766E' },
  timingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timingLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  timingVal: { fontSize: 12.5, fontWeight: '800', color: '#0F172A', flex: 1 },
  subjectsBlock: { gap: 6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: { fontSize: 11.5, fontWeight: '700', color: '#1D4ED8' },
  sendBlock: { gap: 8, marginTop: 2 },
  noteInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12.5,
    color: '#0F172A',
    minHeight: 42,
    maxHeight: 84,
  },
  sendBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  sendBtnDisabled: { opacity: 0.6 },
  sendBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  pendingBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  pendingBannerText: { color: '#B45309', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  acceptedBanner: {
    backgroundColor: '#CCFBF1',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  acceptedBannerText: { color: '#0F766E', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  declinedBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  declinedBannerText: { color: '#B91C1C', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  deskBanner: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  deskBannerTitle: { color: '#334155', fontSize: 12.5, fontWeight: '800' },
  deskBannerSub: { color: '#64748B', fontSize: 11, textAlign: 'center', lineHeight: 15 },
  templateRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tplChip: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  tplChipActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  tplText: { color: '#0F766E', fontSize: 10.5, fontWeight: '700' },
  tplTextActive: { color: '#FFFFFF' },
  privacyNote: { fontSize: 11, color: '#64748B', textAlign: 'center', lineHeight: 16 },
  closeBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
