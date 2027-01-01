import type { DemoRequestItem, MapTeacherItem } from '../api';
import * as React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronRight } from '@/components/ui/icons';
import { getDefaultTeacherAvatar, VERIFY_TICK_ICON } from '@/features/teacher/teacher-avatar';
import { formatDistance } from '@/lib/format-distance';

function getStatusBadge(existingReq?: DemoRequestItem): { label: string; bg: string; color: string } | null {
  if (!existingReq)
    return null;
  if (existingReq.bookingStatus === 'confirmed')
    return { label: 'Your Tutor ✓', bg: '#DCFCE7', color: '#15803D' };
  if (existingReq.bookingStatus === 'parent_booked')
    return { label: 'Booked', bg: '#DBEAFE', color: '#1D4ED8' };
  if (existingReq.status === 'accepted')
    return { label: 'Accepted', bg: '#CCFBF1', color: '#0F766E' };
  return { label: 'Pending', bg: '#FEF3C7', color: '#B45309' };
}

function compactBudget(raw?: string | null): string | null {
  const s = String(raw ?? '').trim();
  if (!s)
    return null;
  const nums = s.replace(/,/g, '').match(/\d+/g)?.map(Number).filter(n => Number.isFinite(n) && n > 0) ?? [];
  if (nums.length >= 2)
    return `₹${nums[0].toLocaleString('en-IN')}–₹${nums[1].toLocaleString('en-IN')}`;
  if (nums.length === 1)
    return `₹${nums[0].toLocaleString('en-IN')}`;
  return s;
}

function formatExpectedFee(raw?: string | null): string {
  const s = String(raw ?? '').trim();
  if (!s)
    return 'Flexible';
  if (s.includes('₹'))
    return s;
  const plainNum = s.replace(/,/g, '');
  if (/^\d+$/.test(plainNum))
    return `₹${Number(plainNum).toLocaleString('en-IN')}`;
  return s;
}

export function MatchedTeacherCard({
  teacher,
  isSelected,
  isBulkSelected,
  existingReq,
  parentBudget,
  onPress,
}: {
  teacher: MapTeacherItem;
  isSelected: boolean;
  isBulkSelected?: boolean;
  existingReq?: DemoRequestItem;
  parentBudget?: string | null;
  onPress: () => void;
}) {
  const isConfirmed = existingReq?.bookingStatus === 'confirmed';
  const feeValue = isConfirmed && existingReq?.agreedMonthlyFee
    ? existingReq.agreedMonthlyFee
    : teacher.matchedMonthlyFee;
  const feeText = feeValue
    ? `₹${feeValue.toLocaleString('en-IN')}/mo`
    : formatExpectedFee(teacher.expectedMonthlyFee);
  const estLabel = !isConfirmed ? compactBudget(parentBudget) : null;
  const reqBadge = getStatusBadge(existingReq);
  const hasRating = typeof teacher.ratingAvg === 'number' && teacher.ratingAvg > 0;
  const availDot = teacher.availabilityColor === 'green'
    ? '#16A34A'
    : teacher.availabilityColor === 'yellow'
      ? '#CA8A04'
      : '#DC2626';

  return (
    <Pressable style={[styles.chipRow, isSelected && styles.chipRowSelected, isBulkSelected && styles.chipRowBulk]} onPress={onPress}>
      <View style={styles.avatarWrap}>
        <View style={styles.avatarCircle}>
          <Image source={teacher.avatar ? { uri: teacher.avatar } : getDefaultTeacherAvatar(teacher.gender)} style={styles.avatarImg} />
        </View>
        {isBulkSelected
          ? (
              <View style={styles.bulkCheckBadge}>
                <Text style={styles.bulkCheckText}>✓</Text>
              </View>
            )
          : <View style={[styles.availDot, { backgroundColor: availDot }]} />}
      </View>

      <View style={styles.infoCol}>
        <View style={styles.titleLine}>
          <Text style={styles.name} numberOfLines={1}>{teacher.name}</Text>
          {teacher.qualificationVerified
            ? <Image source={VERIFY_TICK_ICON} style={{ width: 14, height: 14 }} />
            : null}
          {reqBadge
            ? (
                <View style={[styles.reqPill, { backgroundColor: reqBadge.bg }]}>
                  <Text style={[styles.reqText, { color: reqBadge.color }]}>{reqBadge.label}</Text>
                </View>
              )
            : teacher.isExactMatch
              ? (
                  <View style={styles.matchPill}>
                    <Text style={styles.matchText}>★ Match</Text>
                  </View>
                )
              : null}
        </View>
        <Text style={styles.subText} numberOfLines={1}>
          {`${teacher.primarySubject || 'All Subjects'} • ${formatDistance(teacher.distanceKm)}${teacher.locality ? ` · ${teacher.locality}` : ''}`}
        </Text>
      </View>

      <View style={styles.rightCol}>
        <View style={styles.priceRatingCol}>
          <Text style={styles.feeText} numberOfLines={1}>{feeText}</Text>
          {estLabel
            ? (
                <Text style={styles.estText} numberOfLines={1}>
                  {`vs est. ${estLabel}`}
                </Text>
              )
            : null}
          <View style={[styles.ratingPill, hasRating ? styles.ratingPillActive : styles.ratingPillNew]}>
            <Text style={[styles.ratingText, hasRating ? styles.ratingTextActive : styles.ratingTextNew]}>
              {hasRating ? `★ ${teacher.ratingAvg!.toFixed(1)}` : '★ New'}
            </Text>
          </View>
        </View>
        <ChevronRight size={15} color="#94A3B8" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipRowSelected: {
    borderColor: '#0D9488',
    backgroundColor: '#F0FDFA',
  },
  chipRowBulk: {
    borderColor: '#0D9488',
    borderWidth: 1.5,
    backgroundColor: '#F0FDFA',
  },
  bulkCheckBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 999,
    backgroundColor: '#0D9488',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulkCheckText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  avatarWrap: { position: 'relative' },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: '#0F172A',
    borderWidth: 1.5,
    borderColor: '#35D0BA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitials: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  availDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 11,
    height: 11,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  infoCol: { flex: 1, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 14, fontWeight: '800', color: '#0F172A', flexShrink: 1 },
  matchPill: {
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  matchText: { color: '#0F766E', fontSize: 9.5, fontWeight: '800' },
  reqPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  reqText: { color: '#15803D', fontSize: 9.5, fontWeight: '800' },
  subText: { fontSize: 11.5, color: '#64748B', fontWeight: '500' },
  rightCol: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  priceRatingCol: { alignItems: 'flex-end', gap: 2 },
  feeText: { fontSize: 12.5, fontWeight: '800', color: '#0F766E' },
  estText: { fontSize: 9.5, fontWeight: '600', color: '#64748B' },
  ratingPill: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 999 },
  ratingPillActive: { backgroundColor: '#FEF3C7' },
  ratingPillNew: { backgroundColor: '#F1F5F9' },
  ratingText: { fontSize: 9.5, fontWeight: '800' },
  ratingTextActive: { color: '#B45309' },
  ratingTextNew: { color: '#64748B' },
});
