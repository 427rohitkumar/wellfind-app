import type { LeaderboardResponse } from './api';
import * as React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import Svg, { Path } from 'react-native-svg';

import { ChevronRight, Close } from '@/components/ui/icons';
import { getErrorMessage } from '@/lib/api/client';
import { fetchAreaLeaderboard, toggleAreaLeaderboard } from './api';

function TrophyIcon({ color = '#0F766E', size = 16 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <Path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <Path d="M4 22h16" />
      <Path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <Path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <Path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </Svg>
  );
}

function rankMedalColor(rank: number): { bg: string; text: string } {
  if (rank === 1)
    return { bg: '#FEF3C7', text: '#B45309' };
  if (rank === 2)
    return { bg: '#F1F5F9', text: '#475569' };
  if (rank === 3)
    return { bg: '#FFEDD5', text: '#C2410C' };
  return { bg: '#F8FAFC', text: '#64748B' };
}

function formatMetric(value: number, metric: 'score' | 'streak'): string {
  return metric === 'score' ? `${value}%` : `${value}d streak`;
}

function LeaderboardRows({ board, metric }: { board: LeaderboardResponse; metric: 'score' | 'streak' }) {
  const meInTop = board.entries.some(e => e.isCurrentStudent);

  if (board.entries.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyTitle}>No ranked peers yet</Text>
        <Text style={styles.emptyText}>
          {board.optedIn
            ? 'You are in! Rankings appear as soon as nearby classmates opt in.'
            : 'Opt in above to appear anonymized (initials only) on the Area Leaderboard.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {board.entries.map((entry) => {
        const medal = rankMedalColor(entry.rank);
        return (
          <View
            key={`${entry.rank}-${entry.initials}-${entry.isCurrentStudent ? 'me' : 'p'}`}
            style={[styles.row, entry.isCurrentStudent && styles.rowMine]}
          >
            <View style={[styles.rankBadge, { backgroundColor: medal.bg }]}>
              <Text style={[styles.rankText, { color: medal.text }]}>{`#${entry.rank}`}</Text>
            </View>
            <Text style={styles.initialsText}>{entry.initials}</Text>
            {entry.isCurrentStudent
              ? (
                  <View style={styles.youPill}>
                    <Text style={styles.youText}>You</Text>
                  </View>
                )
              : null}
            <View style={{ flex: 1 }} />
            <Text style={[styles.valueText, entry.isCurrentStudent && { color: '#0F766E' }]}>
              {formatMetric(entry.value, metric)}
            </Text>
          </View>
        );
      })}
      {board.optedIn && !meInTop && board.myEntry.rank !== null
        ? (
            <View style={[styles.row, styles.rowMine, styles.pinnedRow]}>
              <View style={[styles.rankBadge, { backgroundColor: '#CCFBF1' }]}>
                <Text style={[styles.rankText, { color: '#0F766E' }]}>{`#${board.myEntry.rank}`}</Text>
              </View>
              <Text style={styles.initialsText}>{board.myEntry.initials}</Text>
              <View style={styles.youPill}>
                <Text style={styles.youText}>You</Text>
              </View>
              <View style={{ flex: 1 }} />
              <Text style={[styles.valueText, { color: '#0F766E' }]}>
                {formatMetric(board.myEntry.value, metric)}
              </Text>
            </View>
          )
        : null}
    </View>
  );
}

/**
 * Compact "Area Rank" pill card placed at the top of TestsDetailBody.
 * Opens an opt-in, privacy-safe (initials only) leaderboard modal.
 */
export function AreaLeaderboardCard({ demoRequestId }: { demoRequestId: number }) {
  const [open, setOpen] = React.useState(false);
  const [metric, setMetric] = React.useState<'score' | 'streak'>('score');
  const [board, setBoard] = React.useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [toggling, setToggling] = React.useState(false);

  const load = React.useCallback(async (nextMetric: 'score' | 'streak') => {
    setLoading(true);
    try {
      const res = await fetchAreaLeaderboard(demoRequestId, nextMetric);
      setBoard(res);
    }
    catch {
      // keep card calm if offline/unavailable
    }
    finally {
      setLoading(false);
    }
  }, [demoRequestId]);

  React.useEffect(() => {
    void load(metric);
  }, [load, metric]);

  const handleToggleOptIn = async (next: boolean) => {
    setToggling(true);
    try {
      const res = await toggleAreaLeaderboard(demoRequestId, next);
      showMessage({ message: res.message, type: 'success' });
      await load(metric);
    }
    catch (err) {
      showMessage({ message: getErrorMessage(err), type: 'danger' });
    }
    finally {
      setToggling(false);
    }
  };

  const pillHeadline = board?.optedIn && board.myEntry.rank
    ? `Area Rank #${board.myEntry.rank}`
    : board?.optedIn
      ? 'Area Leaderboard Active'
      : 'Join Area Leaderboard';

  const pillSub = board?.optedIn && board.myEntry.rank
    ? `${formatMetric(board.myEntry.value, metric)} · ${board.totalParticipants} peer${board.totalParticipants === 1 ? '' : 's'}`
    : 'Opt-in · Initials only · Same Board & Class';

  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.pillCard, pressed && { opacity: 0.88 }]}
        onPress={() => {
          setOpen(true);
          void load(metric);
        }}
        accessibilityRole="button"
        accessibilityLabel={pillHeadline}
      >
        <View style={styles.pillIconBox}>
          <TrophyIcon color="#338A84" size={16} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.pillTitle} numberOfLines={1}>{pillHeadline}</Text>
          <Text style={styles.pillSub} numberOfLines={1}>{pillSub}</Text>
        </View>
        <ChevronRight size={16} color="#0F766E" />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={styles.pillIconBox}>
                  <TrophyIcon color="#338A84" size={16} />
                </View>
                <Text style={styles.sheetTitle}>Area Leaderboard</Text>
              </View>
              <Pressable onPress={() => setOpen(false)} hitSlop={10}>
                <Close size={18} color="#64748B" />
              </Pressable>
            </View>

            {/* Opt-In Toggle */}
            <View style={styles.optInRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.optInTitle}>Show my initials on Area Leaderboard</Text>
                <Text style={styles.optInSub}>
                  {board?.canToggle === false
                    ? 'Controlled by Parent/Student for privacy.'
                    : `Only "${board?.myEntry.initials || 'S.'}" is shown — never your name or phone.`}
                </Text>
              </View>
              <Switch
                value={Boolean(board?.optedIn)}
                disabled={toggling || board?.canToggle === false}
                onValueChange={v => void handleToggleOptIn(v)}
                trackColor={{ false: '#CBD5E1', true: '#99F6E4' }}
                thumbColor={board?.optedIn ? '#338A84' : '#F8FAFC'}
              />
            </View>

            {/* Metric Tabs */}
            <View style={styles.tabRow}>
              <Pressable
                style={[styles.tabPill, metric === 'score' && styles.tabPillActive]}
                onPress={() => setMetric('score')}
              >
                <Text style={[styles.tabText, metric === 'score' && styles.tabTextActive]}>Top Score</Text>
              </Pressable>
              <Pressable
                style={[styles.tabPill, metric === 'streak' && styles.tabPillActive]}
                onPress={() => setMetric('streak')}
              >
                <Text style={[styles.tabText, metric === 'streak' && styles.tabTextActive]}>Consistency Streak</Text>
              </Pressable>
            </View>

            <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
              {loading && !board
                ? <ActivityIndicator size="small" color="#338A84" style={{ paddingVertical: 28 }} />
                : board
                  ? <LeaderboardRows board={board} metric={metric} />
                  : null}
            </ScrollView>

            <Text style={styles.footerLabel}>
              {board?.peerGroupLabel || 'Same Board · Same Class · Nearby Area'}
            </Text>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  pillIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  pillSub: { fontSize: 11, fontWeight: '600', color: '#0F766E', marginTop: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    paddingBottom: 24,
    maxHeight: '82%',
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  optInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optInTitle: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  optInSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillActive: {
    backgroundColor: '#338A84',
    borderColor: '#338A84',
  },
  tabText: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  scrollBody: { maxHeight: 320 },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowMine: {
    backgroundColor: '#F0FDFA',
    borderColor: '#338A84',
  },
  pinnedRow: {
    marginTop: 6,
    borderStyle: 'dashed',
  },
  rankBadge: {
    minWidth: 34,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  rankText: { fontSize: 12, fontWeight: '800' },
  initialsText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  youPill: {
    backgroundColor: '#338A84',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  youText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  valueText: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 26,
    paddingHorizontal: 16,
    gap: 4,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  emptyText: { fontSize: 12, color: '#64748B', textAlign: 'center', lineHeight: 17 },
  footerLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
    paddingTop: 2,
  },
});
