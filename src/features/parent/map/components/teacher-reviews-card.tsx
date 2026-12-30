import type { MapTeacherItem, TeacherReviewsResponse } from '../api';
import * as React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Polygon } from 'react-native-svg';

import { getErrorMessage } from '@/lib/api/client';
import { fetchTeacherReviews, submitTeacherReview } from '../api';

function StarIcon({ filled, size = 14 }: { filled: boolean; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? '#F59E0B' : '#E2E8F0'}>
      <Polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2" />
    </Svg>
  );
}

function formatReviewDate(iso?: string | null) {
  if (!iso)
    return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()))
    return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function initialsFor(name: string) {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return (p[0]?.[0] || 'P').toUpperCase();
}

function RatingSummaryHeader({
  ratingAvg,
  reviewCount,
  breakdown,
}: {
  ratingAvg: number;
  reviewCount: number;
  breakdown: Record<'5' | '4' | '3' | '2' | '1', number>;
}) {
  const stars = [5, 4, 3, 2, 1] as const;

  return (
    <View style={styles.summaryRow}>
      <View style={styles.scoreCol}>
        <Text style={styles.bigScore}>{ratingAvg > 0 ? ratingAvg.toFixed(1) : '0.0'}</Text>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map(s => (
            <StarIcon key={s} filled={ratingAvg >= s - 0.3} size={13} />
          ))}
        </View>
        <Text style={styles.totalCount}>
          {reviewCount > 0 ? `${reviewCount} review${reviewCount > 1 ? 's' : ''}` : 'No ratings yet'}
        </Text>
      </View>

      <View style={styles.barsCol}>
        {stars.map((star) => {
          const count = breakdown[String(star) as keyof typeof breakdown] ?? 0;
          const pct = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
          return (
            <View key={star} style={styles.barRow}>
              <Text style={styles.barStar}>{`${star} ★`}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${pct}%` }]} />
              </View>
              <Text style={styles.barCount}>{count}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function WriteReviewForm({
  onSubmit,
  busy,
}: {
  onSubmit: (rating: number, comment: string) => void;
  busy: boolean;
}) {
  const [rating, setRating] = React.useState(5);
  const [comment, setComment] = React.useState('');

  return (
    <View style={styles.formBox}>
      <Text style={styles.formTitle}>Rate &amp; Review Your Tutor</Text>
      <View style={styles.pickerRow}>
        {[1, 2, 3, 4, 5].map(s => (
          <Pressable key={s} onPress={() => setRating(s)} hitSlop={6}>
            <StarIcon filled={s <= rating} size={26} />
          </Pressable>
        ))}
        <Text style={styles.pickerLabel}>{`${rating}/5`}</Text>
      </View>
      <TextInput
        style={styles.input}
        value={comment}
        onChangeText={setComment}
        placeholder="Share how teaching quality & progress have been..."
        placeholderTextColor="#94A3B8"
        multiline
        maxLength={300}
      />
      <Pressable
        style={[styles.submitBtn, (busy || comment.trim().length < 3) && styles.disabled]}
        disabled={busy || comment.trim().length < 3}
        onPress={() => onSubmit(rating, comment.trim())}
      >
        <Text style={styles.submitText}>{busy ? 'Submitting...' : 'Submit Review'}</Text>
      </Pressable>
    </View>
  );
}

export function TeacherReviewsCard({ teacher }: { teacher: MapTeacherItem }) {
  const [data, setData] = React.useState<TeacherReviewsResponse>(() => ({
    ratingAvg: teacher.ratingAvg ?? 0,
    reviewCount: teacher.reviewCount ?? 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    reviews: Array.isArray(teacher.reviews) ? teacher.reviews : [],
    canReview: false,
    eligibilityReason: 'Available after booking & completing 1 week of classes',
  }));
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetchTeacherReviews(teacher.id)
      .then((res) => {
        if (active)
          setData(res);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active)
          setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [teacher.id]);

  const handleSubmit = async (rating: number, comment: string) => {
    setSubmitting(true);
    try {
      const res = await submitTeacherReview(teacher.id, { rating, comment });
      setData(res);
      showMessage({ message: res.message || 'Review submitted!', type: 'success' });
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Ratings &amp; Reviews</Text>
        {loading ? <ActivityIndicator size="small" color="#0D9488" /> : null}
      </View>

      <RatingSummaryHeader
        ratingAvg={data.ratingAvg}
        reviewCount={data.reviewCount}
        breakdown={data.breakdown}
      />

      {data.canReview ? <WriteReviewForm onSubmit={handleSubmit} busy={submitting} /> : null}

      <View style={styles.listWrap}>
        {data.reviews.length > 0
          ? data.reviews.map(r => (
              <View key={`${r.parentName}-${r.createdAt ?? r.comment.slice(0, 16)}`} style={styles.reviewItem}>
                <View style={styles.reviewTop}>
                  <View style={styles.reviewerLeft}>
                    <View style={styles.revAvatar}>
                      <Text style={styles.revAvatarText}>{initialsFor(r.parentName)}</Text>
                    </View>
                    <View>
                      <Text style={styles.revName}>{r.parentName}</Text>
                      <Text style={styles.revDate}>
                        {`Verified Parent${r.createdAt ? ` • ${formatReviewDate(r.createdAt)}` : ''}`}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.starBadge, r.rating >= 4 ? styles.starGood : styles.starMid]}>
                    <Text style={[styles.starBadgeText, r.rating >= 4 ? styles.starGoodText : styles.starMidText]}>
                      {`★ ${r.rating}`}
                    </Text>
                  </View>
                </View>
                <Text style={styles.revComment}>{r.comment}</Text>
              </View>
            ))
          : (
              <Text style={styles.emptyText}>No reviews yet.</Text>
            )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  scoreCol: { alignItems: 'center', width: 92, gap: 4 },
  bigScore: { fontSize: 28, fontWeight: '900', color: '#0F172A', lineHeight: 32 },
  starsRow: { flexDirection: 'row', gap: 2 },
  totalCount: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  barsCol: { flex: 1, gap: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barStar: { width: 26, fontSize: 11, fontWeight: '700', color: '#334155' },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: '#F59E0B', borderRadius: 999 },
  barCount: { width: 18, textAlign: 'right', fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  viewOnlyNote: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  viewOnlyText: { fontSize: 11.5, color: '#475569', fontWeight: '600' },
  formBox: {
    backgroundColor: '#F0FDFA',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#99F6E4',
    gap: 8,
  },
  formTitle: { fontSize: 13, fontWeight: '800', color: '#0F766E' },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pickerLabel: { marginLeft: 4, fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 10,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 12.5,
    color: '#0F172A',
  },
  submitBtn: {
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  disabled: { opacity: 0.55 },
  submitText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  listWrap: { gap: 10 },
  reviewItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  reviewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  reviewerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  revAvatar: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  revAvatarText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  revName: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  revDate: { fontSize: 10.5, color: '#64748B', fontWeight: '500' },
  starBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  starGood: { backgroundColor: '#DCFCE7' },
  starMid: { backgroundColor: '#FEF3C7' },
  starBadgeText: { fontSize: 11, fontWeight: '800' },
  starGoodText: { color: '#15803D' },
  starMidText: { color: '#B45309' },
  revComment: { fontSize: 12.5, color: '#334155', lineHeight: 18 },
  emptyText: { fontSize: 12, color: '#64748B', fontStyle: 'italic', lineHeight: 17 },
});
