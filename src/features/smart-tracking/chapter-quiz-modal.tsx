import type { QuizPaperSummary, QuizSubmitResult } from './api';
import * as React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path } from 'react-native-svg';

import { Close } from '@/components/ui/icons';
import { TiltedContentPreview } from '@/components/wf/content-preview-card';
import { getErrorMessage } from '@/lib/api/client';
import { fetchAvailableQuizzes, submitChapterQuiz } from './api';

function QuizIcon({ color = '#338A84', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 11l3 3L22 4" />
      <Path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </Svg>
  );
}

export function ChapterQuizModal({
  paper,
  demoRequestId,
  onSubmitted,
  onClose,
}: {
  paper: QuizPaperSummary | null;
  demoRequestId: number;
  onSubmitted: () => Promise<void>;
  onClose: () => void;
}) {
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [graded, setGraded] = React.useState<QuizSubmitResult['result'] | null>(null);

  React.useEffect(() => {
    setAnswers({});
    setGraded(null);
  }, [paper?.id]);

  if (!paper)
    return null;

  const answeredCount = paper.questions.filter(q => Boolean(answers[q.id])).length;
  const allAnswered = answeredCount === paper.questions.length;

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const payload = {
        paperId: paper.id,
        answers: paper.questions.map(q => ({
          questionId: q.id,
          selectedOption: answers[q.id] || '',
        })),
      };
      const res = await submitChapterQuiz(demoRequestId, payload);
      setGraded(res.result);
      showMessage({ message: res.message, type: 'success' });
      await onSubmitted();
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.title} numberOfLines={1}>{paper.title}</Text>
              <Text style={styles.sub}>
                {graded
                  ? `Graded · ${graded.correctCount}/${paper.questionCount} correct`
                  : `${answeredCount} / ${paper.questionCount} answered · ${paper.totalMarks} marks`}
              </Text>
            </View>
            <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
              <Close size={18} color="#475569" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {graded
              ? (
                  <>
                    <View style={[styles.resultHero, graded.isWeakTopic && styles.resultHeroWarn]}>
                      <Text style={[styles.resultPct, graded.isWeakTopic && { color: '#B45309' }]}>
                        {`${graded.percentage}%`}
                      </Text>
                      <Text style={styles.resultTitle}>
                        {`Score ${graded.score}/${graded.totalMarks} · Grade ${graded.grade}`}
                      </Text>
                      <Text style={styles.resultSub}>
                        {`${graded.correctCount} Correct · ${graded.wrongCount} Wrong · Logged to Tests & Leaderboard`}
                      </Text>
                    </View>

                    {graded.breakdown.map((item, idx) => (
                      <View
                        key={item.questionId}
                        style={[
                          styles.reviewCard,
                          item.isCorrect ? styles.reviewOk : styles.reviewBad,
                        ]}
                      >
                        <Text style={styles.qPrompt}>{`${idx + 1}. ${item.prompt}`}</Text>
                        <Text style={[styles.reviewLine, { color: item.isCorrect ? '#15803D' : '#B91C1C' }]}>
                          {`${item.isCorrect ? '✓' : '✗'} Your answer: ${item.selectedOption || 'Skipped'}`}
                        </Text>
                        {!item.isCorrect
                          ? (
                              <Text style={styles.reviewCorrect}>
                                {`Correct answer: ${item.correctAnswer}`}
                              </Text>
                            )
                          : null}
                      </View>
                    ))}
                  </>
                )
              : (
                  paper.questions.map((q, idx) => {
                    const selected = answers[q.id];
                    return (
                      <View key={q.id} style={styles.qCard}>
                        <Text style={styles.qPrompt}>{`${idx + 1}. ${q.prompt}`}</Text>
                        <View style={styles.optList}>
                          {q.options.map((opt) => {
                            const active = selected === opt;
                            return (
                              <Pressable
                                key={opt}
                                style={[styles.optPill, active && styles.optPillActive]}
                                onPress={() => setAnswers(prev => ({ ...prev, [q.id]: opt }))}
                              >
                                <Text style={[styles.optText, active && styles.optTextActive]}>{opt}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })
                )}
          </ScrollView>

          <View style={styles.footer}>
            {graded
              ? (
                  <Pressable style={styles.primaryBtn} onPress={onClose}>
                    <Text style={styles.primaryText}>Done</Text>
                  </Pressable>
                )
              : (
                  <Pressable
                    style={[styles.primaryBtn, (!allAnswered || submitting) && { opacity: 0.6 }]}
                    disabled={submitting}
                    onPress={() => void handleSubmit()}
                  >
                    {submitting
                      ? <ActivityIndicator size="small" color="#FFFFFF" />
                      : (
                          <Text style={styles.primaryText}>
                            {allAnswered ? 'Submit Quiz' : `Submit Quiz (${answeredCount}/${paper.questionCount})`}
                          </Text>
                        )}
                  </Pressable>
                )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function PracticeQuizzesCard({
  demoRequestId,
  onCompleted,
}: {
  demoRequestId: number;
  onCompleted: () => Promise<void>;
}) {
  const [quizzes, setQuizzes] = React.useState<QuizPaperSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [activePaper, setActivePaper] = React.useState<QuizPaperSummary | null>(null);

  React.useEffect(() => {
    let active = true;
    fetchAvailableQuizzes(demoRequestId)
      .then((list) => {
        if (active)
          setQuizzes(list);
      })
      .catch(() => {
        if (active)
          setQuizzes([]);
      })
      .finally(() => {
        if (active)
          setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [demoRequestId]);

  if (!loading && quizzes.length === 0)
    return null;

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.cardHeadLeft}>
          <QuizIcon color="#338A84" size={16} />
          <Text style={styles.cardTitle}>Practice Quizzes</Text>
        </View>
        <Text style={styles.cardCount}>{loading ? '…' : `${quizzes.length} ready`}</Text>
      </View>

      {loading
        ? <ActivityIndicator size="small" color="#338A84" style={{ paddingVertical: 8 }} />
        : quizzes.slice(0, 6).map(q => (
            <View key={q.id} style={styles.quizRow}>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.quizTitle} numberOfLines={1}>{q.title}</Text>
                <Text style={styles.quizSub}>
                  {`${q.subject} · ${q.questionCount} MCQs · ${q.totalMarks} marks`}
                </Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.takeBtn, pressed && { opacity: 0.85 }]}
                onPress={() => setActivePaper(q)}
              >
                <Text style={styles.takeText}>Take Quiz</Text>
              </Pressable>
            </View>
          ))}

      <ChapterQuizModal
        paper={activePaper}
        demoRequestId={demoRequestId}
        onSubmitted={onCompleted}
        onClose={() => setActivePaper(null)}
      />
      {!loading && quizzes.length > 0
        ? (
            <View style={{ marginHorizontal: -14, marginBottom: -14, marginTop: 4, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, overflow: 'hidden' }}>
              <TiltedContentPreview
                variant="quiz"
                label={quizzes[0].subject || 'quiz'}
                meta={`${quizzes.length} practice ${quizzes.length === 1 ? 'quiz' : 'quizzes'} ready`}
              />
            </View>
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#99F6E4',
    gap: 8,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardHeadLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  cardCount: { fontSize: 11, fontWeight: '700', color: '#0F766E' },
  quizRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  quizTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  quizSub: { fontSize: 11, color: '#64748B' },
  takeBtn: {
    backgroundColor: '#338A84',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  takeText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.56)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  sub: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: { padding: 16, gap: 12 },
  qCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 9,
  },
  qPrompt: { fontSize: 13.5, fontWeight: '700', color: '#0F172A', lineHeight: 19 },
  optList: { gap: 7 },
  optPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.4,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optPillActive: {
    backgroundColor: 'rgba(51, 138, 132, 0.12)',
    borderColor: '#338A84',
  },
  optText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  optTextActive: { color: '#0F766E', fontWeight: '800' },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 22,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  primaryBtn: {
    backgroundColor: '#338A84',
    borderRadius: 14,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  resultHero: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderColor: '#338A84',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 4,
  },
  resultHeroWarn: { backgroundColor: '#FFFBEB', borderColor: '#F59E0B' },
  resultPct: { fontSize: 34, fontWeight: '900', color: '#0F766E' },
  resultTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  resultSub: { fontSize: 12, fontWeight: '600', color: '#475569', textAlign: 'center' },
  reviewCard: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  reviewOk: { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' },
  reviewBad: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  reviewLine: { fontSize: 12.5, fontWeight: '700' },
  reviewCorrect: { fontSize: 12, fontWeight: '700', color: '#15803D' },
});
