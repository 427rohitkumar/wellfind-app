import type { ChapterNoteItem } from './api';
import * as React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ArrowLeft } from '@/components/ui/icons';
import { TiltedContentPreview } from '@/components/wf/content-preview-card';
import { fetchChapterContent } from './api';

type ReaderTab = 'notes' | 'keypoints' | 'videos';

type RichBlock
  = | { kind: 'heading'; text: string }
    | { kind: 'bullet'; text: string }
    | { kind: 'numbered'; index: number; text: string }
    | { kind: 'paragraph'; text: string };

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, '\'');
}

function parseRichHtmlBlocks(raw?: string): RichBlock[] {
  if (!raw)
    return [];
  const blocks: RichBlock[] = [];
  const normalized = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(h[1-6]|p|li|div)>/gi, '</$1>\n');

  const tagPattern = /<(h[1-6]|p|li|div)[^>]*>([\s\S]*?)<\/\1>/gi;
  let match = tagPattern.exec(normalized);
  let orderedCounter = 0;

  while (match !== null) {
    const tag = match[1].toLowerCase();
    const inner = decodeHtmlEntities(match[2].replace(/<(?!\/?(strong|b)\b)[^>]+>/gi, '').trim());
    if (inner) {
      if (tag.startsWith('h')) {
        orderedCounter = 0;
        blocks.push({ kind: 'heading', text: inner.replace(/<\/?(strong|b)>/gi, '') });
      }
      else if (tag === 'li') {
        const before = normalized.slice(Math.max(0, match.index - 80), match.index).toLowerCase();
        const inOl = before.lastIndexOf('<ol') > before.lastIndexOf('<ul') && before.includes('<ol');
        if (inOl || orderedCounter > 0) {
          orderedCounter += 1;
          blocks.push({ kind: 'numbered', index: orderedCounter, text: inner });
        }
        else {
          blocks.push({ kind: 'bullet', text: inner });
        }
      }
      else {
        orderedCounter = 0;
        blocks.push({ kind: 'paragraph', text: inner });
      }
    }
    match = tagPattern.exec(normalized);
  }

  if (blocks.length === 0) {
    const plain = decodeHtmlEntities(raw.replace(/<[^>]+>/g, '\n'))
      .split(/\n+/)
      .map(s => s.trim())
      .filter(Boolean);
    return plain.map(text => ({ kind: 'paragraph', text }));
  }

  return blocks;
}

function InlineFormattedText({
  text,
  fontSize,
  baseColor = '#334155',
}: {
  text: string;
  fontSize: number;
  baseColor?: string;
}) {
  const parts = React.useMemo(() => {
    const tokens: Array<{ bold: boolean; content: string }> = [];
    const re = /<(strong|b)>([\s\S]*?)<\/\1>/gi;
    let lastIdx = 0;
    let m = re.exec(text);
    while (m !== null) {
      if (m.index > lastIdx)
        tokens.push({ bold: false, content: text.slice(lastIdx, m.index) });
      tokens.push({ bold: true, content: m[2] });
      lastIdx = m.index + m[0].length;
      m = re.exec(text);
    }
    if (lastIdx < text.length)
      tokens.push({ bold: false, content: text.slice(lastIdx) });
    return tokens;
  }, [text]);

  return (
    <Text style={{ fontSize, lineHeight: Math.round(fontSize * 1.55), color: baseColor }}>
      {parts.map((part, idx) => (
        <Text
          key={`${idx}-${part.content.slice(0, 8)}`}
          style={part.bold ? { fontWeight: '800', color: '#0F172A' } : undefined}
        >
          {part.content}
        </Text>
      ))}
    </Text>
  );
}

function BookReadIcon({ color = '#338A84', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <Path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </Svg>
  );
}

function PlayIcon({ color = '#FFFFFF', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M8 5v14l11-7z" />
    </Svg>
  );
}

function SkeletonLoader() {
  return (
    <View style={styles.skeletonWrap}>
      <View style={[styles.skelLine, { width: '62%', height: 18 }]} />
      <View style={[styles.skelLine, { width: '96%', height: 13 }]} />
      <View style={[styles.skelLine, { width: '88%', height: 13 }]} />
      <View style={styles.skelCard}>
        <View style={[styles.skelLine, { width: '35%', height: 11 }]} />
        <View style={[styles.skelLine, { width: '92%', height: 12 }]} />
        <View style={[styles.skelLine, { width: '80%', height: 12 }]} />
      </View>
      <View style={[styles.skelLine, { width: '94%', height: 13 }]} />
      <View style={[styles.skelLine, { width: '74%', height: 13 }]} />
    </View>
  );
}

function NoteCard({
  note,
  activeTab,
  fontSize,
}: {
  note: ChapterNoteItem;
  activeTab: ReaderTab;
  fontSize: number;
}) {
  const blocks = React.useMemo(() => parseRichHtmlBlocks(note.body), [note.body]);
  const showNotes = activeTab === 'notes';
  const showKeyPoints = activeTab === 'keypoints';
  const showVideos = activeTab === 'videos';

  if (showKeyPoints && note.keyPoints.length === 0)
    return null;
  if (showVideos && note.videos.length === 0)
    return null;

  return (
    <View style={styles.noteCard}>
      <View style={styles.noteHead}>
        <Text style={[styles.noteTitle, { fontSize: fontSize + 1.5 }]}>{note.title}</Text>
        {note.access === 'private'
          ? (
              <View style={styles.privatePill}>
                <Text style={styles.privateText}>Smart Note</Text>
              </View>
            )
          : null}
      </View>

      {showNotes && note.intro
        ? <Text style={[styles.introText, { fontSize, lineHeight: Math.round(fontSize * 1.55) }]}>{note.intro}</Text>
        : null}

      {showKeyPoints && note.keyPoints.length > 0
        ? (
            <View style={styles.kpBox}>
              <Text style={styles.kpLabel}>Key Takeaways</Text>
              {note.keyPoints.map(pt => (
                <View key={pt} style={styles.kpRow}>
                  <View style={styles.kpDot} />
                  <Text style={[styles.kpText, { fontSize, lineHeight: Math.round(fontSize * 1.5) }]}>{pt}</Text>
                </View>
              ))}
            </View>
          )
        : null}

      {showNotes && blocks.length > 0
        ? (
            <View style={styles.bodyBlock}>
              {blocks.map((blk, idx) => {
                if (blk.kind === 'heading') {
                  return (
                    <Text key={`h-${idx}`} style={[styles.blockHeading, { fontSize: fontSize + 1 }]}>
                      {blk.text}
                    </Text>
                  );
                }
                if (blk.kind === 'bullet') {
                  return (
                    <View key={`b-${idx}`} style={styles.listRow}>
                      <View style={styles.bulletDot} />
                      <View style={{ flex: 1 }}>
                        <InlineFormattedText text={blk.text} fontSize={fontSize} />
                      </View>
                    </View>
                  );
                }
                if (blk.kind === 'numbered') {
                  return (
                    <View key={`n-${idx}`} style={styles.listRow}>
                      <Text style={[styles.numBadge, { fontSize: fontSize - 1 }]}>{`${blk.index}.`}</Text>
                      <View style={{ flex: 1 }}>
                        <InlineFormattedText text={blk.text} fontSize={fontSize} />
                      </View>
                    </View>
                  );
                }
                return <InlineFormattedText key={`p-${idx}`} text={blk.text} fontSize={fontSize} />;
              })}
            </View>
          )
        : null}

      {showVideos && note.videos.length > 0
        ? (
            <View style={styles.videoList}>
              {note.videos.map(v => (
                <Pressable
                  key={v.videoId}
                  style={({ pressed }) => [styles.videoBtn, pressed && { opacity: 0.85 }]}
                  onPress={() => {
                    void Linking.openURL(`https://www.youtube.com/watch?v=${encodeURIComponent(v.videoId)}`).catch(() => undefined);
                  }}
                >
                  <PlayIcon color="#FFFFFF" size={14} />
                  <Text style={styles.videoBtnText} numberOfLines={1}>{v.title}</Text>
                </Pressable>
              ))}
            </View>
          )
        : null}
    </View>
  );
}

export function ChapterContentModal({
  target,
  demoRequestId,
  board,
  studentClass,
  onClose,
}: {
  target: { subject: string; chapterTitle: string } | null;
  demoRequestId: number;
  board?: string;
  studentClass?: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = React.useState(false);
  const [notes, setNotes] = React.useState<ChapterNoteItem[]>([]);
  const [error, setError] = React.useState('');
  const [fontSize, setFontSize] = React.useState(13.5);
  const [activeTab, setActiveTab] = React.useState<ReaderTab>('notes');

  React.useEffect(() => {
    if (!target)
      return;
    let active = true;
    setLoading(true);
    setError('');
    setNotes([]);
    setActiveTab('notes');
    fetchChapterContent(demoRequestId, {
      subject: target.subject,
      chapterTitle: target.chapterTitle,
      board,
      studentClass,
    })
      .then((res) => {
        if (active)
          setNotes(res.notes ?? []);
      })
      .catch(() => {
        if (active)
          setError('Unable to load notes right now. Please try again.');
      })
      .finally(() => {
        if (active)
          setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [target, demoRequestId, board, studentClass]);

  const hasKeyPoints = React.useMemo(() => notes.some(n => n.keyPoints.length > 0), [notes]);
  const hasVideos = React.useMemo(() => notes.some(n => n.videos.length > 0), [notes]);
  const availableTabs: Array<{ key: ReaderTab; label: string }> = React.useMemo(() => {
    const list: Array<{ key: ReaderTab; label: string }> = [{ key: 'notes', label: 'Notes' }];
    if (hasKeyPoints)
      list.push({ key: 'keypoints', label: 'Key Points' });
    if (hasVideos)
      list.push({ key: 'videos', label: 'Videos' });
    return list;
  }, [hasKeyPoints, hasVideos]);

  return (
    <Modal visible={target !== null} transparent={false} animationType="fade" onRequestClose={onClose}>
      <View style={styles.fullPage}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
          <Pressable
            style={styles.backBtn}
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back to chapters"
          >
            <ArrowLeft width={18} height={18} color="#FFFFFF" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>{target?.chapterTitle || 'Chapter Notes'}</Text>
            <Text style={styles.sub} numberOfLines={1}>{target?.subject || 'Chapter Content'}</Text>
          </View>
          <View style={styles.fontToggle}>
            <Pressable
              style={styles.fontBtn}
              onPress={() => setFontSize(s => Math.max(12, s - 1))}
              accessibilityRole="button"
              accessibilityLabel="Decrease text size"
            >
              <Text style={styles.fontBtnText}>A-</Text>
            </Pressable>
            <Pressable
              style={styles.fontBtn}
              onPress={() => setFontSize(s => Math.min(18, s + 1))}
              accessibilityRole="button"
              accessibilityLabel="Increase text size"
            >
              <Text style={styles.fontBtnText}>A+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.contentWrap}>
          {!loading && notes.length > 0 && availableTabs.length > 1
            ? (
                <View style={styles.tabsRow}>
                  {availableTabs.map((t) => {
                    const active = activeTab === t.key;
                    return (
                      <Pressable
                        key={t.key}
                        style={[styles.tabPill, active && styles.tabPillActive]}
                        onPress={() => setActiveTab(t.key)}
                      >
                        <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )
            : null}

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[styles.scrollBody, { paddingBottom: Math.max(insets.bottom, 16) + 32 }]}
            showsVerticalScrollIndicator={false}
          >
            {loading
              ? <SkeletonLoader />
              : error
                ? (
                    <View style={styles.centerBox}>
                      <Text style={styles.errorText}>{error}</Text>
                    </View>
                  )
                : notes.length === 0
                  ? (
                      <View style={styles.emptyBox}>
                        <BookReadIcon color="#94A3B8" size={28} />
                        <Text style={styles.emptyTitle}>Coming Soon</Text>
                        <Text style={styles.emptyText}>
                          Notes for this chapter are being added by your board team.
                        </Text>
                      </View>
                    )
                  : notes.map(n => (
                      <NoteCard key={n.id} note={n} activeTab={activeTab} fontSize={fontSize} />
                    ))}
          </ScrollView>
          {!loading && notes.length > 0
            ? (
                <TiltedContentPreview
                  variant="notes"
                  monogram={(target?.subject || 'N').slice(0, 2)}
                  label={target?.subject || 'chapter'}
                  meta={`${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · ${studentClass || 'Class'}`}
                />
              )
            : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fullPage: {
    flex: 1,
    backgroundColor: '#101D36',
  },
  contentWrap: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#101D36',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16.5, fontWeight: '800', color: '#FFFFFF' },
  sub: { fontSize: 11.5, fontWeight: '600', color: '#94A3B8', marginTop: 1 },
  fontToggle: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    padding: 2,
    gap: 2,
  },
  fontBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  fontBtnText: { fontSize: 11, fontWeight: '800', color: '#338A84' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  tabPillActive: { backgroundColor: '#338A84' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  scrollBody: { padding: 16, gap: 12 },
  skeletonWrap: { gap: 10, paddingVertical: 8 },
  skelLine: { backgroundColor: '#E2E8F0', borderRadius: 6 },
  skelCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 4,
  },
  centerBox: { paddingVertical: 44, alignItems: 'center', gap: 10 },
  errorText: { fontSize: 13, color: '#DC2626', fontWeight: '600', textAlign: 'center' },
  emptyBox: {
    paddingVertical: 40,
    paddingHorizontal: 22,
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19 },
  noteCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 11,
  },
  noteHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  noteTitle: { flex: 1, fontWeight: '800', color: '#0F172A' },
  privatePill: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  privateText: { fontSize: 10, fontWeight: '800', color: '#0F766E' },
  introText: { color: '#334155', fontWeight: '500' },
  kpBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    gap: 8,
  },
  kpLabel: { fontSize: 10.5, fontWeight: '800', color: '#338A84', textTransform: 'uppercase', letterSpacing: 0.6 },
  kpRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  kpDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#338A84', marginTop: 8 },
  kpText: { flex: 1, color: '#0F172A', fontWeight: '500' },
  bodyBlock: { gap: 8 },
  blockHeading: { fontWeight: '800', color: '#0F766E', marginTop: 4 },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingLeft: 2 },
  bulletDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#338A84', marginTop: 8 },
  numBadge: { fontWeight: '800', color: '#338A84', minWidth: 18, marginTop: 2 },
  videoList: { gap: 8 },
  videoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#338A84',
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  videoBtnText: { flex: 1, color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
