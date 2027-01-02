import type { SyllabusItem } from './api';
import * as React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type BookTheme = {
  cover: string;
  spine: string;
  soft: string;
  accent: string;
  label: string;
};

const BOOK_PALETTES: Array<{ match: RegExp; theme: BookTheme }> = [
  { match: /math/i, theme: { cover: '#0F766E', spine: '#0D5E58', soft: '#CCFBF1', accent: '#14B8A6', label: 'M' } },
  { match: /social|history|civics|geo/i, theme: { cover: '#C2410C', spine: '#9A3412', soft: '#FFEDD5', accent: '#F97316', label: 'SS' } },
  { match: /science|physics/i, theme: { cover: '#1D4ED8', spine: '#1E40AF', soft: '#DBEAFE', accent: '#3B82F6', label: 'S' } },
  { match: /chem/i, theme: { cover: '#6D28D9', spine: '#5B21B6', soft: '#EDE9FE', accent: '#8B5CF6', label: 'C' } },
  { match: /bio/i, theme: { cover: '#15803D', spine: '#166534', soft: '#DCFCE7', accent: '#22C55E', label: 'B' } },
  { match: /eng/i, theme: { cover: '#4338CA', spine: '#3730A3', soft: '#E0E7FF', accent: '#6366F1', label: 'E' } },
  { match: /hindi|sanskrit/i, theme: { cover: '#BE123C', spine: '#9F1239', soft: '#FFE4E6', accent: '#F43F5E', label: 'H' } },
  { match: /comp|coding|it/i, theme: { cover: '#334155', spine: '#1E293B', soft: '#E2E8F0', accent: '#64748B', label: 'CS' } },
];

const FALLBACK_THEMES: BookTheme[] = [
  { cover: '#0F766E', spine: '#0D5E58', soft: '#CCFBF1', accent: '#14B8A6', label: 'BK' },
  { cover: '#1D4ED8', spine: '#1E40AF', soft: '#DBEAFE', accent: '#3B82F6', label: 'BK' },
  { cover: '#7C3AED', spine: '#6D28D9', soft: '#EDE9FE', accent: '#8B5CF6', label: 'BK' },
  { cover: '#B45309', spine: '#92400E', soft: '#FEF3C7', accent: '#F59E0B', label: 'BK' },
];

function getBookTheme(subject: string): BookTheme {
  const found = BOOK_PALETTES.find(p => p.match.test(subject));
  if (found)
    return found.theme;
  let hash = 0;
  for (let i = 0; i < subject.length; i++)
    hash += subject.charCodeAt(i);
  const base = FALLBACK_THEMES[hash % FALLBACK_THEMES.length];
  return { ...base, label: subject.trim().slice(0, 2).toUpperCase() || 'BK' };
}

function OpenBookSvg({ color = '#FFFFFF', size = 28 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22V5.5z" />
      <Path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5A2.5 2.5 0 0 1 22 22V5.5z" />
      <Circle cx="16.5" cy="9" r="0.6" fill={color} />
    </Svg>
  );
}

function TrashSvg({ color = '#94A3B8', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </Svg>
  );
}

function ChevronBackSvg({ color = '#0F766E' }: { color?: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M15 18l-6-6 6-6" />
    </Svg>
  );
}

function ChevronRightSvg({ color = '#94A3B8' }: { color?: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 18l6-6-6-6" />
    </Svg>
  );
}

function fmtStamp(iso?: string | null): string {
  if (!iso)
    return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()))
    return '';
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

export function SubjectBookCard({
  subject,
  chapters,
  isTeacher,
  onOpen,
  onDelete,
}: {
  subject: string;
  chapters: SyllabusItem[];
  isTeacher: boolean;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const theme = getBookTheme(subject);
  const done = chapters.filter(c => Boolean(c.teacherChecked || c.studentChecked || c.status === 'completed')).length;
  const total = chapters.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const fullDone = total > 0 && done === total;

  return (
    <Pressable
      style={({ pressed }) => [styles.bookCard, pressed && styles.bookCardPressed]}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Open ${subject} book`}
    >
      <View style={[styles.bookCover, { backgroundColor: theme.cover }]}>
        <View style={[styles.bookSpine, { backgroundColor: theme.spine }]} />
        <Svg width={68} height={68} viewBox="0 0 68 68" style={styles.coverDecor}>
          <Circle cx="54" cy="14" r="24" fill="rgba(255,255,255,0.12)" />
          <Rect x="10" y="42" width="40" height="4" rx="2" fill="rgba(255,255,255,0.18)" />
        </Svg>
        <View style={styles.coverTopRow}>
          <View style={styles.coverSymbolBadge}>
            <Text style={styles.coverSymbolText}>{theme.label}</Text>
          </View>
          {isTeacher
            ? (
                <Pressable
                  hitSlop={8}
                  style={styles.coverTrashBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    onDelete();
                  }}
                  accessibilityLabel={`Delete ${subject}`}
                >
                  <TrashSvg color="#FFFFFF" size={12} />
                </Pressable>
              )
            : null}
        </View>
        <View style={styles.coverIconWrap}>
          <OpenBookSvg color="#FFFFFF" size={28} />
        </View>
        <Text style={styles.coverCountText}>
          {`${total} Chapter${total === 1 ? '' : 's'}`}
        </Text>
      </View>

      <View style={styles.bookBody}>
        <Text style={styles.bookTitle} numberOfLines={2}>{subject}</Text>
        <View style={styles.bookMetaRow}>
          <Text style={[styles.bookPct, fullDone && { color: '#15803D' }]}>
            {fullDone ? 'Done ✓' : `${done}/${total} · ${pct}%`}
          </Text>
          <Text style={[styles.openHint, { color: theme.cover }]}>Open →</Text>
        </View>
        <View style={styles.bookProgressTrack}>
          <View
            style={[
              styles.bookProgressFill,
              { width: `${pct}%`, backgroundColor: fullDone ? '#16A34A' : theme.accent },
            ]}
          />
        </View>
      </View>
    </Pressable>
  );
}

export function SubjectBooksGrid({
  subjects,
  grouped,
  isTeacher,
  onSelectSubject,
  onDeleteSubject,
}: {
  subjects: string[];
  grouped: Record<string, SyllabusItem[]>;
  isTeacher: boolean;
  onSelectSubject: (subject: string) => void;
  onDeleteSubject: (subject: string) => void;
}) {
  return (
    <View style={styles.sectionWrap}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Subject Books</Text>
        <Text style={styles.sectionHint}>Tap a book to view chapters</Text>
      </View>
      <View style={styles.grid}>
        {subjects.map(s => (
          <SubjectBookCard
            key={s}
            subject={s}
            chapters={grouped[s] ?? []}
            isTeacher={isTeacher}
            onOpen={() => onSelectSubject(s)}
            onDelete={() => onDeleteSubject(s)}
          />
        ))}
      </View>
    </View>
  );
}

function CheckSvg({ color = '#FFFFFF' }: { color?: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 6L9 17l-5-5" />
    </Svg>
  );
}

function ChapterRowCard({
  item,
  index,
  theme,
  isTeacher,
  completedAt,
  onOpenContent,
  onToggleChapter,
  onDeleteChapter,
}: {
  item: SyllabusItem;
  index: number;
  theme: BookTheme;
  isTeacher: boolean;
  completedAt?: string;
  onOpenContent: () => void;
  onToggleChapter: (actor: 'teacher' | 'student') => void;
  onDeleteChapter: () => void;
}) {
  const checked = Boolean(item.teacherChecked || item.studentChecked || item.status === 'completed');
  const stamp = checked ? fmtStamp(completedAt || item.teacherCheckedAt || (item as { updatedAt?: string }).updatedAt) : '';

  return (
    <View style={[styles.chapterCard, checked && styles.chapterCardDone]}>
      <View style={styles.chapterMain}>
        <Pressable
          hitSlop={8}
          onPress={() => onToggleChapter(isTeacher ? 'teacher' : 'student')}
          style={[styles.checkbox, checked && styles.checkboxChecked]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          accessibilityLabel={`Mark ${item.chapterTitle} complete`}
        >
          {checked ? <CheckSvg color="#FFFFFF" /> : null}
        </Pressable>

        <Pressable
          style={styles.chapterBodyTap}
          onPress={onOpenContent}
          accessibilityRole="button"
          accessibilityLabel={`Open content for ${item.chapterTitle}`}
        >
          <View style={styles.chapterInfo}>
            <Text style={[styles.chapterTitle, checked && styles.chapterTitleDone]} numberOfLines={2}>
              {`${index + 1}. ${item.chapterTitle}`}
            </Text>
            <View style={styles.chapterMetaRow}>
              <View style={[styles.notesTag, { backgroundColor: checked ? '#DCFCE7' : theme.soft, borderColor: checked ? '#86EFAC' : 'transparent' }]}>
                <Text style={[styles.notesTagText, { color: checked ? '#15803D' : theme.cover }]}>Notes &amp; Content</Text>
              </View>
              {stamp ? <Text style={styles.stampText}>{stamp}</Text> : null}
            </View>
          </View>
        </Pressable>

        {isTeacher
          ? (
              <Pressable hitSlop={8} style={styles.chapTrashBtn} onPress={onDeleteChapter} accessibilityLabel={`Delete ${item.chapterTitle}`}>
                <TrashSvg color="#DC2626" size={13} />
              </Pressable>
            )
          : null}

        <Pressable hitSlop={6} onPress={onOpenContent} accessibilityLabel={`View ${item.chapterTitle}`}>
          <ChevronRightSvg color="#94A3B8" />
        </Pressable>
      </View>
    </View>
  );
}

export function SubjectBookDetailView({
  subject,
  chapters,
  isTeacher,
  completedTimes,
  onBack,
  onAddChapter,
  onDeleteSubject,
  onDeleteChapter,
  onToggleChapter,
  onOpenChapterContent,
}: {
  subject: string;
  chapters: SyllabusItem[];
  isTeacher: boolean;
  completedTimes: Record<number, string>;
  onBack: () => void;
  onAddChapter: () => void;
  onDeleteSubject: () => void;
  onDeleteChapter: (item: SyllabusItem) => void;
  onToggleChapter: (item: SyllabusItem, actor: 'teacher' | 'student') => void;
  onOpenChapterContent: (item: SyllabusItem) => void;
}) {
  const theme = getBookTheme(subject);
  const done = chapters.filter(c => Boolean(c.teacherChecked || c.studentChecked || c.status === 'completed')).length;
  const total = chapters.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <View style={styles.detailWrap}>
      <View style={styles.breadcrumbBar}>
        <Pressable style={styles.backPill} onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to all subjects">
          <ChevronBackSvg color="#0F766E" />
          <Text style={styles.backPillText}>All Books</Text>
        </Pressable>
        <Text style={styles.crumbSep}>/</Text>
        <Text style={styles.crumbCurrent} numberOfLines={1}>{subject}</Text>
      </View>

      <View style={[styles.bookBanner, { backgroundColor: theme.cover }]}>
        <View style={[styles.bannerSpine, { backgroundColor: theme.spine }]} />
        <View style={styles.bannerTop}>
          <View style={styles.bannerIconBox}>
            <OpenBookSvg color="#FFFFFF" size={26} />
          </View>
          <View style={styles.bannerText}>
            <Text style={styles.bannerTitle} numberOfLines={2}>{subject}</Text>
            <Text style={styles.bannerSub}>
              {`${total} Chapter${total === 1 ? '' : 's'} · ${done} Done · ${pct}%`}
            </Text>
          </View>
          {isTeacher
            ? (
                <Pressable style={styles.bannerTrashBtn} onPress={onDeleteSubject} hitSlop={8}>
                  <TrashSvg color="#FFFFFF" size={14} />
                </Pressable>
              )
            : null}
        </View>
        <View style={styles.bannerTrack}>
          <View style={[styles.bannerFill, { width: `${pct}%` }]} />
        </View>
      </View>

      <View style={styles.chaptersList}>
        {chapters.length === 0
          ? (
              <View style={styles.emptyChaptersBox}>
                <Text style={styles.emptyChaptersTitle}>No chapters yet</Text>
                <Text style={styles.emptyChaptersSub}>
                  {isTeacher
                    ? 'Tap "Add Chapter" below to build this book index.'
                    : 'Your teacher has not added chapters for this subject yet.'}
                </Text>
              </View>
            )
          : chapters.map((item, idx) => (
              <ChapterRowCard
                key={item.id}
                item={item}
                index={idx}
                theme={theme}
                isTeacher={isTeacher}
                completedAt={completedTimes[item.id]}
                onOpenContent={() => onOpenChapterContent(item)}
                onToggleChapter={actor => onToggleChapter(item, actor)}
                onDeleteChapter={() => onDeleteChapter(item)}
              />
            ))}
      </View>

      {isTeacher
        ? (
            <Pressable
              style={({ pressed }) => [styles.addChapterBtn, pressed && { opacity: 0.85 }]}
              onPress={onAddChapter}
              accessibilityRole="button"
              accessibilityLabel={`Add chapter in ${subject}`}
            >
              <Text style={styles.addChapterText}>+ Add Chapter</Text>
            </Pressable>
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrap: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  sectionHint: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  bookCard: {
    width: '48%',
    flexGrow: 1,
    maxWidth: '48.6%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  bookCardPressed: { transform: [{ scale: 0.98 }], opacity: 0.92 },
  bookCover: { height: 112, padding: 11, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' },
  bookSpine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 7 },
  coverDecor: { position: 'absolute', right: -10, top: -10 },
  coverTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 4 },
  coverSymbolBadge: { backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  coverSymbolText: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 },
  coverTrashBtn: { width: 24, height: 24, borderRadius: 999, backgroundColor: 'rgba(15,23,42,0.28)', alignItems: 'center', justifyContent: 'center' },
  coverIconWrap: { alignItems: 'center', justifyContent: 'center', paddingLeft: 4 },
  coverCountText: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.92)', paddingLeft: 4 },
  bookBody: { padding: 11, gap: 7 },
  bookTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', minHeight: 36 },
  bookMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bookPct: { fontSize: 11.5, fontWeight: '700', color: '#0F766E' },
  openHint: { fontSize: 11, fontWeight: '800' },
  bookProgressTrack: { height: 6, borderRadius: 999, backgroundColor: '#F1F5F9', overflow: 'hidden' },
  bookProgressFill: { height: '100%', borderRadius: 999 },
  detailWrap: { gap: 12 },
  breadcrumbBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  backPillText: { fontSize: 12, fontWeight: '800', color: '#0F766E' },
  crumbSep: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },
  crumbCurrent: { flex: 1, fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  bookBanner: { borderRadius: 18, padding: 15, gap: 12, position: 'relative', overflow: 'hidden' },
  bannerSpine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 8 },
  bannerTop: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 4 },
  bannerIconBox: { width: 46, height: 46, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  bannerText: { flex: 1, gap: 2 },
  bannerTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  bannerSub: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.88)' },
  bannerTrashBtn: { width: 32, height: 32, borderRadius: 999, backgroundColor: 'rgba(15,23,42,0.25)', alignItems: 'center', justifyContent: 'center' },
  bannerTrack: { height: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden', marginLeft: 4 },
  bannerFill: { height: '100%', borderRadius: 999, backgroundColor: '#FFFFFF' },
  chaptersList: { gap: 10 },
  emptyChaptersBox: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 20, alignItems: 'center', gap: 6 },
  emptyChaptersTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  emptyChaptersSub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', lineHeight: 18 },
  chapterCard: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' },
  chapterCardDone: { borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' },
  chapterMain: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, paddingVertical: 12 },
  chapterBodyTap: { flex: 1 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#16A34A',
    borderColor: '#16A34A',
  },
  chapterInfo: { flex: 1, gap: 4 },
  chapterTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  chapterTitleDone: { color: '#15803D' },
  chapterMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  notesTag: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  notesTagText: { fontSize: 10.5, fontWeight: '700', color: '#0F766E' },
  stampText: { fontSize: 10.5, color: '#64748B', fontWeight: '500' },
  chapTrashBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center' },
  addChapterBtn: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#5EEAD4',
    backgroundColor: '#F0FDFA',
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
  },
  addChapterText: { fontSize: 13.5, fontWeight: '800', color: '#0F766E' },
});
