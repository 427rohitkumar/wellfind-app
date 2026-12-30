import type { TeacherDemoRequest } from './requests-data';
import { useFocusEffect, useRouter } from 'expo-router';
import * as React from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronRight, Close, Search } from '@/components/ui/icons';
import { Screen } from '@/components/wf';
import { useRequestBadgeStore } from '@/features/notifications/request-badge-store';
import { client } from '@/lib/api/client';
import { formatDistance } from '@/lib/format-distance';

const PARENT_ICON = require('../../../assets/parents-with-child.png');
const STUDENT_ICON = require('../../../assets/student-with-book.png');

type StageMeta = {
  badge: string;
  badgeBg: string;
  badgeColor: string;
  hint: string;
  hintColor: string;
};

function isClassActive(item: TeacherDemoRequest): boolean {
  if (item.bookingStatus !== 'confirmed')
    return false;
  if (item.agreedMonthlyFee && !item.parentFeeConfirmed)
    return false;
  return true;
}

function getStageMeta(item: TeacherDemoRequest): StageMeta {
  const who = item.requesterType === 'Student' ? 'student' : 'parent';
  const fee = item.agreedMonthlyFee ? `₹${item.agreedMonthlyFee.toLocaleString('en-IN')}/mo` : null;

  if (item.status === 'declined' || item.status === 'cancelled')
    return { badge: item.status.toUpperCase(), badgeBg: '#FEE2E2', badgeColor: '#DC2626', hint: 'Closed request', hintColor: '#94A3B8' };
  if (item.bookingStatus === 'confirmed') {
    if (fee && !item.parentFeeConfirmed)
      return { badge: 'FEE PENDING', badgeBg: '#FEF3C7', badgeColor: '#B45309', hint: `Fee confirm pending (${who})`, hintColor: '#B45309' };
    return { badge: 'ACTIVE ✓', badgeBg: '#DCFCE7', badgeColor: '#15803D', hint: 'Classes active', hintColor: '#15803D' };
  }
  if (item.bookingStatus === 'parent_booked')
    return { badge: 'BOOKED', badgeBg: '#DBEAFE', badgeColor: '#1D4ED8', hint: 'Set fee & confirm', hintColor: '#1D4ED8' };
  if (item.status === 'accepted')
    return { badge: 'CALL NOW', badgeBg: '#CCFBF1', badgeColor: '#0F766E', hint: `Call ${who} to schedule`, hintColor: '#0F766E' };
  if (item.initiatedBy === 'teacher')
    return { badge: 'SENT', badgeBg: '#E0E7FF', badgeColor: '#4338CA', hint: 'Waiting for reply', hintColor: '#4338CA' };
  return { badge: 'NEW', badgeBg: '#FEF3C7', badgeColor: '#B45309', hint: 'New demo request', hintColor: '#B45309' };
}

function RequestSummaryCard({
  item,
  onPress,
}: {
  item: TeacherDemoRequest;
  onPress: () => void;
}) {
  const reqName = item.requirement?.name || 'Parent';
  const avatarUrl = item.parentUser?.avatarUrl;
  const fallbackImg = item.requesterType === 'Student' ? STUDENT_ICON : PARENT_ICON;
  const stage = getStageMeta(item);
  const metaParts = [
    item.requesterType,
    item.requirement?.studentClass,
    item.requirement?.board,
    item.distanceKm != null ? formatDistance(item.distanceKm) : null,
  ].filter(Boolean);
  const feeLabel = item.agreedMonthlyFee
    ? `₹${item.agreedMonthlyFee.toLocaleString('en-IN')}/mo`
    : item.requirement?.budgetRange
      ? `Est. ${item.requirement.budgetRange.replace(/\s*\/\s*month/i, '/mo')}`
      : null;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <Image source={avatarUrl ? { uri: avatarUrl } : fallbackImg} style={styles.avatarImg} />

      <View style={styles.infoCol}>
        <View style={styles.topLine}>
          <Text style={styles.name} numberOfLines={1}>{reqName}</Text>
          <View style={styles.rightCol}>
            <View style={[styles.badge, { backgroundColor: stage.badgeBg }]}>
              <Text style={[styles.badgeText, { color: stage.badgeColor }]}>{stage.badge}</Text>
            </View>
            <ChevronRight size={15} color="#94A3B8" />
          </View>
        </View>

        <Text style={styles.subLine} numberOfLines={1}>
          {metaParts.join(' · ')}
        </Text>

        <View style={styles.bottomLine}>
          <Text style={[styles.stageHint, { color: stage.hintColor }]} numberOfLines={1}>
            {stage.hint}
          </Text>
          {feeLabel
            ? (
                <Text style={item.agreedMonthlyFee ? styles.feeText : styles.budgetText} numberOfLines={1}>
                  {feeLabel}
                </Text>
              )
            : null}
        </View>
      </View>
    </Pressable>
  );
}

function RequestFilterBar({
  filter,
  items,
  onSelect,
}: {
  filter: 'all' | 'pending' | 'accepted';
  items: TeacherDemoRequest[];
  onSelect: (next: 'all' | 'pending' | 'accepted') => void;
}) {
  return (
    <View style={styles.filterRow}>
      {(['all', 'pending', 'accepted'] as const).map((key) => {
        const active = filter === key;
        const count = key === 'all' ? items.length : items.filter(i => i.status === key).length;
        return (
          <Pressable
            key={key}
            style={[styles.filterPill, active && styles.filterPillActive]}
            onPress={() => onSelect(key)}
          >
            <Text style={[styles.filterText, active && styles.filterTextActive]}>
              {key.charAt(0).toUpperCase() + key.slice(1)}
              {' ('}
              {count}
              )
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function matchesQuery(item: TeacherDemoRequest, q: string): boolean {
  if (!q)
    return true;
  const hay = [
    item.requirement?.name,
    item.requirement?.locality,
    item.requirement?.studentClass,
    item.requirement?.board,
    item.subjects,
    item.requesterType,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}

export function TeacherRequestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = React.useState<TeacherDemoRequest[]>([]);
  const [filter, setFilter] = React.useState<'all' | 'pending' | 'accepted'>('all');
  const [query, setQuery] = React.useState('');
  const [refreshing, setRefreshing] = React.useState(false);

  const syncTeacherRequests = useRequestBadgeStore(s => s.syncTeacherRequests);
  const markTeacherRequestSeen = useRequestBadgeStore(s => s.markTeacherRequestSeen);

  const load = React.useCallback(async () => {
    try {
      const { data } = await client.get<{ requests: TeacherDemoRequest[] }>('/api/teachers/me/demo-requests');
      const list = data.requests ?? [];
      setItems(list);
      syncTeacherRequests(list);
    }
    catch {
      setItems([]);
    }
  }, [syncTeacherRequests]);

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load]),
  );

  const requestItems = React.useMemo(
    () => items.filter(i => !isClassActive(i) && i.status !== 'declined' && i.status !== 'cancelled'),
    [items],
  );
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = requestItems.filter(i => (filter === 'all' ? true : i.status === filter) && matchesQuery(i, normalizedQuery));

  return (
    <Screen
      title="Requests"
      subtitle="See call, booking & fee status at a glance"
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load().finally(() => setRefreshing(false));
      }}
      bottomInset={insets.bottom + 70}
    >
      <View style={styles.searchBox}>
        <Search size={17} color="#64748B" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name, area, class or subject..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
          returnKeyType="search"
        />
        {query.length > 0
          ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Close size={16} color="#64748B" />
              </Pressable>
            )
          : null}
      </View>

      <RequestFilterBar filter={filter} items={requestItems} onSelect={setFilter} />

      <View style={styles.list}>
        {filtered.length === 0
          ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  {requestItems.length === 0 ? 'No pending demo requests.' : 'No matching requests found.'}
                </Text>
              </View>
            )
          : filtered.map(item => (
              <RequestSummaryCard
                key={item.id}
                item={item}
                onPress={() => {
                  markTeacherRequestSeen(item.id);
                  router.push(`/request/${item.id}` as any);
                }}
              />
            ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0F172A', paddingVertical: 0 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  previewNotice: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  previewNoticeText: { fontSize: 11.5, color: '#1E40AF', fontWeight: '600', lineHeight: 16 },
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  avatarImg: { width: 42, height: 42, borderRadius: 999, backgroundColor: '#F1F5F9' },
  infoCol: { flex: 1, minWidth: 0, gap: 3 },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  name: { flex: 1, minWidth: 0, fontSize: 14, fontWeight: '800', color: '#0F172A' },
  subLine: { fontSize: 11.5, fontWeight: '500', color: '#64748B' },
  bottomLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 1 },
  stageHint: { flex: 1, minWidth: 0, fontSize: 11, fontWeight: '700' },
  feeText: { fontSize: 11.5, fontWeight: '800', color: '#0F766E', flexShrink: 0 },
  budgetText: { fontSize: 11, fontWeight: '600', color: '#64748B', flexShrink: 0 },
  rightCol: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 },
  badge: { backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 999 },
  badgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.2 },
});
