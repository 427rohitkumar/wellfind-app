import type { MapTeacherItem } from '../api';
import * as React from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ShieldCheck } from '@/components/ui/icons';
import { formatDistance } from '@/lib/format-distance';

function scheduleLabel(val: string | null) {
  if (val === 'mon_fri')
    return 'Mon – Fri';
  if (val === 'mon_sat')
    return 'Mon – Sat';
  if (val === 'mon_sun')
    return 'Mon – Sun';
  if (val === 'alternate')
    return 'Alternate Days';
  return 'Mon – Sat';
}

function ProfileMetricsRow({ teacher }: { teacher: MapTeacherItem }) {
  const rating = teacher.ratingAvg && teacher.ratingAvg > 0
    ? `${teacher.ratingAvg.toFixed(1)} (${teacher.reviewCount ?? 0})`
    : 'New';
  const attendance = teacher.attendancePercent ?? 100;

  return (
    <View style={styles.metricsRow}>
      <View style={styles.metricPill}>
        <Text style={styles.metricVal}>
          ★
          {' '}
          {rating}
        </Text>
        <Text style={styles.metricLbl}>Rating</Text>
      </View>
      <View style={styles.metricPill}>
        <Text style={styles.metricVal}>
          {attendance}
          %
        </Text>
        <Text style={styles.metricLbl}>Attendance</Text>
      </View>
      <View style={styles.metricPill}>
        <Text style={styles.metricVal}>{teacher.reliabilityLabel || 'Reliable'}</Text>
        <Text style={styles.metricLbl}>Reliability</Text>
      </View>
    </View>
  );
}

function ProfileBadgesRow({ teacher }: { teacher: MapTeacherItem }) {
  return (
    <View style={styles.badgesRow}>
      {teacher.qualificationVerified
        ? (
            <View style={styles.verifiedBadge}>
              <ShieldCheck size={12} color="#0F766E" />
              <Text style={styles.verifiedText}>Qualification Verified</Text>
            </View>
          )
        : null}
      <View style={[styles.modeBadge, teacher.saasOptIn ? styles.modeSaas : styles.modeLead]}>
        <Text style={[styles.modeText, teacher.saasOptIn ? styles.modeTextSaas : styles.modeTextLead]}>
          {teacher.saasOptIn ? 'Smart Tracking' : 'Basic Tuition'}
        </Text>
      </View>
    </View>
  );
}

export function RichTeacherProfileModal({
  teacher,
  onClose,
}: {
  teacher: MapTeacherItem | null;
  onClose: () => void;
}) {
  if (!teacher)
    return null;

  const feeText = teacher.matchedMonthlyFee
    ? `₹${teacher.matchedMonthlyFee.toLocaleString('en-IN')}/month`
    : (teacher.expectedMonthlyFee || 'Flexible');
  const reviews = Array.isArray(teacher.reviews) ? teacher.reviews : [];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            <Text style={styles.name}>{teacher.name}</Text>
            <Text style={styles.meta}>
              {`${formatDistance(teacher.distanceKm)} away • ${teacher.locality || 'Nearby'}`}
            </Text>

            <ProfileBadgesRow teacher={teacher} />
            <ProfileMetricsRow teacher={teacher} />

            {teacher.teachingHighlight
              ? (
                  <View style={styles.uspBox}>
                    <Text style={styles.uspLabel}>Teaching Highlight</Text>
                    <Text style={styles.uspText}>{teacher.teachingHighlight}</Text>
                  </View>
                )
              : null}

            <View style={styles.detailsBox}>
              <Text style={styles.detailLine}>{`Subjects: ${teacher.primarySubject || '—'}`}</Text>
              <Text style={styles.detailLine}>{`Classes: ${teacher.classLevels || '—'} • Boards: ${teacher.boards || '—'}`}</Text>
              <Text style={styles.detailLine}>{`Qualification: ${teacher.qualification || '—'} • Exp: ${teacher.experienceYears || '—'}`}</Text>
              <Text style={styles.detailLine}>{`Schedule: ${scheduleLabel(teacher.teachingSchedule)}`}</Text>
              <Text style={styles.detailLine}>{`Monthly Fee: ${feeText}`}</Text>
            </View>

            {teacher.sampleVideoUrl
              ? (
                  <Pressable
                    style={styles.videoBtn}
                    onPress={() => void Linking.openURL(teacher.sampleVideoUrl!)}
                  >
                    <Text style={styles.videoBtnText}>▶ Watch Sample Teaching Video</Text>
                  </Pressable>
                )
              : (
                  <Text style={styles.noVideoText}>Sample teaching video not uploaded yet.</Text>
                )}

            <View style={styles.reviewsBox}>
              <Text style={styles.reviewsHeading}>Parent Reviews</Text>
              {reviews.length > 0
                ? reviews.slice(0, 3).map(r => (
                    <View key={`${r.parentName}-${r.createdAt ?? r.comment.slice(0, 16)}`} style={styles.reviewItem}>
                      <Text style={styles.reviewAuthor}>
                        {`${r.parentName} • ★ ${r.rating}`}
                      </Text>
                      <Text style={styles.reviewComment}>{r.comment}</Text>
                    </View>
                  ))
                : <Text style={styles.noVideoText}>No parent reviews yet.</Text>}
            </View>
          </ScrollView>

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
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '84%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  scrollBody: { gap: 10, paddingBottom: 4 },
  name: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  meta: { fontSize: 12.5, color: '#64748B', fontWeight: '600', marginTop: -4 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedText: { color: '#0F766E', fontSize: 11, fontWeight: '800' },
  modeBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  modeSaas: { backgroundColor: '#DCFCE7' },
  modeLead: { backgroundColor: '#F1F5F9' },
  modeText: { fontSize: 11, fontWeight: '800' },
  modeTextSaas: { color: '#15803D' },
  modeTextLead: { color: '#475569' },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricPill: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  metricVal: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  metricLbl: { fontSize: 10, fontWeight: '600', color: '#64748B', marginTop: 2 },
  uspBox: {
    backgroundColor: '#F0FDFA',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#99F6E4',
    padding: 10,
    gap: 3,
  },
  uspLabel: { fontSize: 11, fontWeight: '800', color: '#0F766E' },
  uspText: { fontSize: 12.5, color: '#134E4A', lineHeight: 18 },
  detailsBox: { gap: 4 },
  detailLine: { fontSize: 12.5, color: '#334155', lineHeight: 18 },
  videoBtn: {
    backgroundColor: '#1D4ED8',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  videoBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  noVideoText: { fontSize: 11.5, color: '#64748B', fontStyle: 'italic' },
  reviewsBox: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
    gap: 6,
  },
  reviewsHeading: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  reviewItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    gap: 2,
  },
  reviewAuthor: { fontSize: 11.5, fontWeight: '800', color: '#0F172A' },
  reviewComment: { fontSize: 12, color: '#475569', lineHeight: 17 },
  closeBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  closeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
