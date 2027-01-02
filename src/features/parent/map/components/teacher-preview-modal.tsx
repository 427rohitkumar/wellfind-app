import type { DemoRequestItem, MapTeacherItem } from '../api';
import * as React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Clock, ShieldCheck, Users } from '@/components/ui/icons';
import { getDefaultTeacherAvatar, UNVERIFY_TICK_ICON, VERIFY_TICK_ICON } from '@/features/teacher/teacher-avatar';
import { formatDistance } from '@/lib/format-distance';
import { sendDemoLabel } from '../api';

function PinIcon() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21s-6-5.7-6-10.5a6 6 0 1112 0C18 15.3 12 21 12 21z" stroke="#64748B" strokeWidth={2} />
      <Circle cx={12} cy={10.5} r={2} fill="#64748B" />
    </Svg>
  );
}

function BookIcon({ color = '#475569', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </Svg>
  );
}

function SparkleIcon({ color = '#0F766E', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
    </Svg>
  );
}

function SendIcon({ color = '#FFFFFF', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M22 2L11 13" />
      <Path d="M22 2l-7 20-4-9-9-4 20-7z" />
    </Svg>
  );
}

function reqStatusLabel(existingReq?: DemoRequestItem) {
  if (!existingReq)
    return null;
  if (existingReq.bookingStatus === 'confirmed')
    return 'Your Tutor ✓';
  if (existingReq.bookingStatus === 'parent_booked')
    return 'Booked (Pending)';
  if (existingReq.status === 'accepted')
    return 'Accepted ✓';
  return 'Requested ✓';
}

function PreviewInfoSection({
  teacher,
  feeText,
}: {
  teacher: MapTeacherItem;
  feeText: string;
}) {
  return (
    <>
      <View style={styles.badgesRow}>
        {teacher.isExactMatch
          ? (
              <View style={styles.matchPill}>
                <ShieldCheck size={11} color="#0F766E" />
                <Text style={styles.matchText}>Best Match</Text>
              </View>
            )
          : null}
        <View style={styles.ratingPill}>
          <Text style={styles.ratingText}>
            ★
            {' '}
            {teacher.ratingAvg && teacher.ratingAvg > 0 ? teacher.ratingAvg.toFixed(1) : 'New'}
          </Text>
        </View>
      </View>

      <View style={styles.gridRow}>
        <View style={styles.infoBox}>
          <Text style={styles.boxLabel}>SUBJECTS</Text>
          <Text style={styles.boxValue} numberOfLines={2}>
            {teacher.primarySubject || 'All School Subjects'}
          </Text>
        </View>
        <View style={[styles.infoBox, styles.feeBox]}>
          <Text style={styles.boxLabel}>MONTHLY FEE</Text>
          <Text style={styles.feeValue} numberOfLines={1}>{feeText}</Text>
        </View>
      </View>

      <View style={styles.metaList}>
        <View style={styles.metaLine}>
          <Clock size={13} color="#0D9488" />
          <Text style={styles.metaText}>
            {`Experience: ${teacher.experienceYears || 'Fresher / Qualified'}`}
          </Text>
        </View>
        <View style={styles.metaLine}>
          <Users size={13} color="#0D9488" />
          <Text style={styles.metaText}>
            {teacher.activeStudentsCount > 0
              ? `Teaching ${teacher.activeStudentsCount} active student${teacher.activeStudentsCount > 1 ? 's' : ''}`
              : 'Available for new students'}
          </Text>
        </View>
      </View>
    </>
  );
}

function StudyModeToggle({
  trackingMode,
  addonFee,
  onChange,
}: {
  trackingMode: 'basic' | 'smart';
  addonFee: number;
  onChange: (next: 'basic' | 'smart') => void;
}) {
  return (
    <View style={styles.modeToggleWrap}>
      <Text style={styles.modeToggleLabel}>Preferred Study Mode</Text>
      <View style={styles.modeToggleTrack}>
        <Pressable
          style={[styles.modeToggleBtn, trackingMode === 'smart' && styles.modeToggleBtnSmart]}
          onPress={() => onChange('smart')}
        >
          <SparkleIcon color={trackingMode === 'smart' ? '#FFFFFF' : '#0D9488'} size={13} />
          <Text style={[styles.modeToggleText, styles.modeToggleTextSmartIdle, trackingMode === 'smart' && styles.modeToggleTextActive]}>
            {`Smart (+₹${addonFee})`}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.modeToggleBtn, trackingMode === 'basic' && styles.modeToggleBtnActive]}
          onPress={() => onChange('basic')}
        >
          <BookIcon color={trackingMode === 'basic' ? '#334155' : '#64748B'} size={13} />
          <Text style={[styles.modeToggleText, trackingMode === 'basic' && styles.modeToggleTextBasicActive]}>Basic</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function TeacherPreviewModal({
  teacher,
  existingReq,
  busy,
  onClose,
  onRequestDemo,
  onViewProfile,
}: {
  teacher: MapTeacherItem | null;
  existingReq?: DemoRequestItem;
  busy: boolean;
  onClose: () => void;
  onRequestDemo: (trackingMode: 'basic' | 'smart') => void;
  onViewProfile: () => void;
}) {
  const [trackingMode, setTrackingMode] = React.useState<'basic' | 'smart'>('smart');

  if (!teacher)
    return null;

  const isConfirmed = existingReq?.bookingStatus === 'confirmed';
  const addonFee = teacher.saasAddonFee && teacher.saasAddonFee > 0 ? teacher.saasAddonFee : 200;
  const baseFeeValue = isConfirmed && existingReq?.agreedMonthlyFee
    ? existingReq.agreedMonthlyFee
    : teacher.matchedMonthlyFee;
  const feeValue = baseFeeValue && !isConfirmed && trackingMode === 'smart'
    ? baseFeeValue + addonFee
    : baseFeeValue;
  const feeText = feeValue
    ? `₹${feeValue.toLocaleString('en-IN')}/mo`
    : (teacher.expectedMonthlyFee || 'Flexible');
  const statusText = reqStatusLabel(existingReq);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={e => e.stopPropagation()}>
          <View style={styles.headerRow}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatar}>
                <Image source={teacher.avatar ? { uri: teacher.avatar } : getDefaultTeacherAvatar(teacher.gender)} style={styles.avatarImg} />
              </View>
              <View style={[styles.avatarTickBadge, !teacher.qualificationVerified && styles.avatarTickBadgeUnverified]}>
                <Image
                  source={teacher.qualificationVerified ? VERIFY_TICK_ICON : UNVERIFY_TICK_ICON}
                  style={styles.avatarTickImg}
                  resizeMode="contain"
                />
              </View>
            </View>
            <View style={styles.titleCol}>
              <Text style={styles.name} numberOfLines={1}>{teacher.name}</Text>
              <View style={styles.locRow}>
                <PinIcon />
                <Text style={styles.locText} numberOfLines={1}>
                  {`${formatDistance(teacher.distanceKm)}${teacher.locality ? ` • ${teacher.locality}` : ''}`}
                </Text>
              </View>
            </View>
            <Pressable style={styles.closeX} onPress={onClose} hitSlop={8}>
              <Text style={styles.closeXText}>✕</Text>
            </Pressable>
          </View>

          <PreviewInfoSection teacher={teacher} feeText={feeText} />

          {!statusText ? <StudyModeToggle trackingMode={trackingMode} addonFee={addonFee} onChange={setTrackingMode} /> : null}

          {!statusText
            ? (
                <Text style={styles.privacyHint}>
                  Your phone stays hidden until you accept.
                </Text>
              )
            : null}

          <View style={styles.actionsRow}>
            {statusText
              ? (
                  <View style={styles.statusBanner}>
                    <Text style={styles.statusBannerText}>{statusText}</Text>
                  </View>
                )
              : (
                  <Pressable
                    style={[styles.demoBtn, busy && styles.disabled]}
                    disabled={busy}
                    onPress={() => onRequestDemo(trackingMode)}
                  >
                    <SendIcon color="#FFFFFF" size={14} />
                    <Text style={styles.demoBtnText}>
                      {busy ? 'Sending...' : sendDemoLabel(teacher.demoDays)}
                    </Text>
                  </Pressable>
                )}
            <Pressable style={styles.profileBtn} onPress={onViewProfile}>
              <Text style={styles.profileBtnText}>View Profile</Text>
            </Pressable>
          </View>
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
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { position: 'relative' },
  avatarTickBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    elevation: 2,
  },
  avatarTickBadgeUnverified: {
    backgroundColor: '#64748B',
    borderColor: '#FFFFFF',
  },
  avatarTickImg: { width: 13, height: 13 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  titleCol: { flex: 1, gap: 3 },
  name: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  closeX: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeXText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  matchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  matchText: { color: '#0F766E', fontSize: 11, fontWeight: '800' },
  modeBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: '#F1F5F9' },
  modeText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  modeToggleWrap: { gap: 6 },
  modeToggleLabel: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  modeToggleTrack: { flexDirection: 'row', backgroundColor: '#F0FDFA', borderRadius: 11, padding: 3, gap: 3, borderWidth: 1, borderColor: '#CCFBF1' },
  modeToggleBtn: { flex: 1, flexDirection: 'row', gap: 5, paddingVertical: 8.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modeToggleBtnActive: { backgroundColor: '#CBD5E1' },
  modeToggleBtnSmart: { backgroundColor: '#0D9488' },
  modeToggleText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  modeToggleTextBasicActive: { color: '#334155' },
  modeToggleTextSmartIdle: { color: '#0F766E' },
  modeToggleTextActive: { color: '#FFFFFF' },
  ratingPill: { backgroundColor: '#FEF3C7', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  ratingText: { color: '#B45309', fontSize: 11, fontWeight: '800' },
  gridRow: { flexDirection: 'row', gap: 10 },
  infoBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  feeBox: { backgroundColor: '#F0FDFA', borderColor: '#CCFBF1' },
  boxLabel: { fontSize: 10, fontWeight: '800', color: '#64748B', letterSpacing: 0.4 },
  boxValue: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  feeValue: { fontSize: 14, fontWeight: '800', color: '#0F766E' },
  metaList: { gap: 6 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metaText: { fontSize: 12.5, color: '#334155', fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  demoBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.6 },
  demoBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  statusBanner: {
    flex: 1,
    backgroundColor: '#CCFBF1',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statusBannerText: { color: '#0F766E', fontSize: 13, fontWeight: '800' },
  profileBtn: {
    borderWidth: 1.2,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  profileBtnText: { color: '#0F172A', fontSize: 13, fontWeight: '800' },
  bulkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bulkRowActive: { backgroundColor: '#F0FDFA', borderColor: '#0D9488' },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  checkMark: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  bulkText: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  bulkTextActive: { color: '#0F766E' },
  privacyHint: { fontSize: 11, color: '#64748B', fontWeight: '600', textAlign: 'center' },
});
