import * as React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type ContentPreviewVariant = 'books' | 'notes' | 'quiz';

/**
 * Lightweight native tilted-frame preview strip matching the CRM Content Studio cards
 * (teal book spine for syllabus/books, layered note sheet for notes, MCQ badge for quizzes).
 */
export function TiltedContentPreview({
  variant = 'notes',
  monogram = 'WF',
  label,
  meta,
}: {
  variant?: ContentPreviewVariant;
  monogram?: string;
  label: string;
  meta?: string;
}) {
  const isBooks = variant === 'books';
  const isQuiz = variant === 'quiz';
  const tagText = isBooks ? 'BOOKS' : isQuiz ? 'MCQ' : 'NOTES';
  const tagStyle = isQuiz ? styles.tagAmber : styles.tagTeal;
  const tagTextStyle = isQuiz ? styles.tagTextAmber : styles.tagTextTeal;

  return (
    <View style={styles.stage}>
      <View style={[styles.frame, isBooks ? styles.tiltLeft : styles.tiltRight]}>
        <View style={styles.headRow}>
          <Text style={styles.slugText} numberOfLines={1}>
            {label.toLowerCase().replace(/\s+/g, '-')}
          </Text>
          <View style={[styles.tag, tagStyle]}>
            <Text style={[styles.tagText, tagTextStyle]}>{tagText}</Text>
          </View>
        </View>

        {isBooks
          ? (
              <View style={styles.bodyRow}>
                <View style={styles.bookSpine}>
                  <Text style={styles.bookMono}>{monogram.slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={styles.linesCol}>
                  {['Ch 1', 'Ch 2', 'Ch 3'].map((ch, idx) => (
                    <View key={ch} style={styles.chRow}>
                      <Text style={styles.chLabel}>{ch}</Text>
                      <View style={[styles.bar, { width: idx === 0 ? '68%' : idx === 1 ? '50%' : '60%' }, idx === 0 && styles.barTeal]} />
                    </View>
                  ))}
                  {meta ? <Text style={styles.metaText} numberOfLines={1}>{meta}</Text> : null}
                </View>
              </View>
            )
          : (
              <View style={styles.bodyRow}>
                <View style={styles.sheetIcon}>
                  <View style={styles.sheetTopLine} />
                  <View style={styles.sheetLine} />
                  <View style={[styles.sheetLine, { width: '82%' }]} />
                  <View style={styles.sheetFoot}>
                    <View style={[styles.sheetCheck, isQuiz && { backgroundColor: '#D97706' }]} />
                    <View style={[styles.sheetLine, { width: '58%', backgroundColor: 'rgba(51,138,132,0.32)' }]} />
                  </View>
                </View>
                <View style={styles.linesCol}>
                  <View style={styles.chRow}>
                    <Text style={[styles.miniPill, isQuiz && styles.miniPillAmber]}>{isQuiz ? 'Q1' : 'KEY'}</Text>
                    <View style={[styles.bar, styles.barTeal, { width: '62%' }]} />
                  </View>
                  <View style={styles.chRow}>
                    <Text style={styles.miniPillAmber}>{isQuiz ? 'ANS' : 'PYQ'}</Text>
                    <View style={[styles.bar, { width: '48%' }]} />
                  </View>
                  {meta ? <Text style={styles.metaText} numberOfLines={1}>{meta}</Text> : null}
                </View>
              </View>
            )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: 92,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    overflow: 'hidden',
    position: 'relative',
  },
  frame: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: -10,
    height: 90,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 6,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.07,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  tiltLeft: { transform: [{ rotate: '-1.1deg' }] },
  tiltRight: { transform: [{ rotate: '1deg' }] },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  slugText: { flex: 1, fontSize: 9.5, fontWeight: '700', color: '#338A84', letterSpacing: 0.3 },
  tag: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4 },
  tagTeal: { backgroundColor: 'rgba(51, 138, 132, 0.14)' },
  tagAmber: { backgroundColor: 'rgba(245, 158, 11, 0.16)' },
  tagText: { fontSize: 8.5, fontWeight: '800', letterSpacing: 0.4 },
  tagTextTeal: { color: '#0F766E' },
  tagTextAmber: { color: '#B45309' },
  bodyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bookSpine: {
    width: 34,
    height: 42,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    borderTopRightRadius: 7,
    borderBottomRightRadius: 7,
    borderLeftWidth: 4,
    borderLeftColor: '#0B5A54',
    backgroundColor: '#338A84',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookMono: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  sheetIcon: {
    width: 36,
    height: 44,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    padding: 5,
    gap: 4,
  },
  sheetTopLine: { height: 3, width: '72%', borderRadius: 2, backgroundColor: '#338A84' },
  sheetLine: { height: 2.5, width: '100%', borderRadius: 2, backgroundColor: '#CBD5E1' },
  sheetFoot: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 'auto' },
  sheetCheck: { width: 6, height: 6, borderRadius: 2, backgroundColor: '#338A84' },
  linesCol: { flex: 1, gap: 4 },
  chRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chLabel: { fontSize: 8.5, fontWeight: '800', color: '#338A84', width: 22 },
  miniPill: {
    fontSize: 8,
    fontWeight: '800',
    color: '#0F766E',
    backgroundColor: 'rgba(51, 138, 132, 0.14)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    overflow: 'hidden',
  },
  miniPillAmber: {
    fontSize: 8,
    fontWeight: '800',
    color: '#B45309',
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    overflow: 'hidden',
  },
  bar: { height: 5, borderRadius: 4, backgroundColor: '#CBD5E1' },
  barTeal: { backgroundColor: 'rgba(51, 138, 132, 0.34)' },
  metaText: { fontSize: 8.5, fontWeight: '600', color: '#64748B' },
});
