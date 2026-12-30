import type { Allocation } from '../api';
import type { TeacherDemoRequest } from '../requests-data';
import { useFocusEffect, useRouter } from 'expo-router';
import * as React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ChevronRight, Clock, Close, Search, Users } from '@/components/ui/icons';
import { QueryState, Screen } from '@/components/wf';
import { client, getErrorMessage } from '@/lib/api/client';
import { AllocationCard } from '../allocation-card';
import { useMyAllocations } from '../api';
import { fetchTeacherOnboarding } from '../onboarding/api';

type StudentTab = 'active' | 'left';
type ModeFilter = 'all' | 'smart' | 'basic';
type LeftFilter = 'all' | 'demo_dropped' | 'left_inactive';

function FilterLinesIcon({ color = '#64748B', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 6h18" />
      <Path d="M7 12h10" />
      <Path d="M10 18h4" />
    </Svg>
  );
}

function PinIcon({ color = '#64748B', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <Circle cx="12" cy="10" r="3" />
    </Svg>
  );
}

function ConfirmedModel2StudentCard({
  item,
  onPress,
}: {
  item: TeacherDemoRequest;
  saasEnabled?: boolean;
  onPress: () => void;
}) {
  const name = item.requirement?.name || 'Active Student';
  const meta = [item.requirement?.studentClass, item.requirement?.board, item.subjects].filter(Boolean).join(' • ');
  const isSmart = item.trackingMode ? item.trackingMode === 'smart' : Boolean(item.smartTrackingEnabled);
  const feeText = item.agreedMonthlyFee ? `₹${item.agreedMonthlyFee.toLocaleString('en-IN')}/mo` : null;
  const hasInfo = Boolean(item.requirement?.locality || item.preferredSlot || feeText);
  const pendingFromParent = !isSmart && item.smartTrackingRequestedBy === 'parent';
  const pendingFromTeacher = !isSmart && item.smartTrackingRequestedBy === 'teacher';

  return (
    <Pressable
      style={({ pressed }) => [styles.m2Card, pressed && styles.cardPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open details for ${name}`}
    >
      <View style={styles.m2Top}>
        <View style={styles.m2Avatar}>
          <Text style={styles.m2AvatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.m2Identity}>
          <Text style={styles.m2Name} numberOfLines={1}>{name}</Text>
          <Text style={styles.m2Meta} numberOfLines={1}>{meta || 'Confirmed Home Tuition'}</Text>
        </View>
        <View style={styles.activeBadge}>
          <View style={styles.activeBadgeDot} />
          <Text style={styles.activeText}>ACTIVE</Text>
        </View>
      </View>

      {hasInfo
        ? (
            <View style={styles.m2InfoGrid}>
              <View style={styles.m2InfoLeft}>
                {item.requirement?.locality
                  ? (
                      <View style={styles.m2InfoItem}>
                        <PinIcon color="#64748B" size={13} />
                        <Text style={styles.m2InfoText} numberOfLines={1}>{item.requirement.locality}</Text>
                      </View>
                    )
                  : null}
                {item.preferredSlot
                  ? (
                      <View style={styles.m2InfoItem}>
                        <Clock color="#64748B" size={13} />
                        <Text style={styles.m2InfoText} numberOfLines={1}>{item.preferredSlot}</Text>
                      </View>
                    )
                  : null}
              </View>
              {feeText
                ? (
                    <View style={styles.m2FeeBox}>
                      <Text style={styles.m2FeeLabel}>Monthly Fee</Text>
                      <Text style={styles.m2FeeValue}>{feeText}</Text>
                    </View>
                  )
                : null}
            </View>
          )
        : null}

      <View style={styles.m2Footer}>
        <View style={styles.m2ModeGroup}>
          <View style={[styles.modePill, isSmart ? styles.modeSmart : styles.modeBasic]}>
            <View style={[styles.modeDot, isSmart ? styles.modeDotSmart : styles.modeDotBasic]} />
            <Text style={[styles.modeText, isSmart ? styles.modeTextSmart : styles.modeTextBasic]}>
              {isSmart ? 'Smart Tracking' : 'Basic Plan'}
            </Text>
          </View>
          {pendingFromParent
            ? (
                <View style={styles.reqBadgeParent}>
                  <Text style={styles.reqBadgeParentText}>Smart Request</Text>
                </View>
              )
            : pendingFromTeacher
              ? (
                  <View style={styles.reqBadgeSent}>
                    <Text style={styles.reqBadgeSentText}>Sent</Text>
                  </View>
                )
              : null}
        </View>
        <View style={styles.m2ActionWrap}>
          <Text style={styles.m2ActionText}>
            {pendingFromParent ? 'Review' : isSmart ? 'Open Tracking' : 'View Details'}
          </Text>
          <ChevronRight size={15} color="#0F766E" />
        </View>
      </View>
    </Pressable>
  );
}

function SparkleIcon({ color = '#0F766E', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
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

function StudentsStatsRow({
  activeCount,
  smartCount,
  baseCount,
}: {
  activeCount: number;
  smartCount: number;
  baseCount: number;
}) {
  return (
    <View style={styles.statsRow}>
      <View style={styles.statCard}>
        <View style={styles.statTopRow}>
          <Text style={[styles.statValue, { color: '#0B69A3' }]}>{activeCount}</Text>
          <View style={[styles.statIconBox, { backgroundColor: '#E0F2FE' }]}>
            <Users color="#0B69A3" size={14} />
          </View>
        </View>
        <View style={styles.statLabelRow}>
          <View style={[styles.statDot, { backgroundColor: '#22C55E' }]} />
          <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            Active
          </Text>
        </View>
      </View>

      <View style={styles.statCard}>
        <View style={styles.statTopRow}>
          <Text style={[styles.statValue, { color: '#0F766E' }]}>{smartCount}</Text>
          <View style={[styles.statIconBox, { backgroundColor: '#CCFBF1' }]}>
            <SparkleIcon color="#0F766E" size={14} />
          </View>
        </View>
        <View style={styles.statLabelRow}>
          <View style={[styles.statDot, { backgroundColor: '#0D9488' }]} />
          <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            Smart Plan
          </Text>
        </View>
      </View>

      <View style={styles.statCard}>
        <View style={styles.statTopRow}>
          <Text style={[styles.statValue, { color: '#475569' }]}>{baseCount}</Text>
          <View style={[styles.statIconBox, { backgroundColor: '#F1F5F9' }]}>
            <BookIcon color="#475569" size={13} />
          </View>
        </View>
        <View style={styles.statLabelRow}>
          <View style={[styles.statDot, { backgroundColor: '#94A3B8' }]} />
          <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            Base Plan
          </Text>
        </View>
      </View>
    </View>
  );
}

function StudentsSegmentTabs({
  tab,
  activeCount,
  leftCount,
  onChange,
}: {
  tab: StudentTab;
  activeCount: number;
  leftCount: number;
  onChange: (next: StudentTab) => void;
}) {
  return (
    <View style={styles.segmentTrack}>
      <Pressable
        style={[styles.segmentBtn, tab === 'active' && styles.segmentBtnActive]}
        onPress={() => onChange('active')}
        accessibilityRole="tab"
        accessibilityState={{ selected: tab === 'active' }}
      >
        <Text style={[styles.segmentText, tab === 'active' && styles.segmentTextActive]}>
          {`Active (${activeCount})`}
        </Text>
      </Pressable>
      <Pressable
        style={[styles.segmentBtn, tab === 'left' && styles.segmentBtnActive]}
        onPress={() => onChange('left')}
        accessibilityRole="tab"
        accessibilityState={{ selected: tab === 'left' }}
      >
        <Text style={[styles.segmentText, tab === 'left' && styles.segmentTextActive]}>
          {`Left / Inactive (${leftCount})`}
        </Text>
      </Pressable>
    </View>
  );
}

function StudentsSearchBar({
  query,
  hasActiveFilter,
  onChangeQuery,
  onOpenFilter,
}: {
  query: string;
  hasActiveFilter: boolean;
  onChangeQuery: (value: string) => void;
  onOpenFilter: () => void;
}) {
  return (
    <View style={styles.searchRow}>
      <View style={styles.searchBox}>
        <Search color="#94A3B8" size={18} />
        <TextInput
          value={query}
          onChangeText={onChangeQuery}
          placeholder="Search student by name or area..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
        />
        {query.length > 0
          ? (
              <Pressable onPress={() => onChangeQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                <Close color="#94A3B8" size={16} />
              </Pressable>
            )
          : null}
      </View>
      <Pressable
        style={[styles.filterBtn, hasActiveFilter && styles.filterBtnActive]}
        onPress={onOpenFilter}
        accessibilityRole="button"
        accessibilityLabel="Filter students"
      >
        <FilterLinesIcon color={hasActiveFilter ? '#0F766E' : '#64748B'} size={18} />
        {hasActiveFilter ? <View style={styles.filterDot} /> : null}
      </Pressable>
    </View>
  );
}

function LeftReasonChips({
  value,
  allCount,
  demoDroppedCount,
  leftInactiveCount,
  onChange,
}: {
  value: LeftFilter;
  allCount: number;
  demoDroppedCount: number;
  leftInactiveCount: number;
  onChange: (next: LeftFilter) => void;
}) {
  const options: { key: LeftFilter; label: string }[] = [
    { key: 'all', label: `All (${allCount})` },
    { key: 'demo_dropped', label: `Demo Not Continued (${demoDroppedCount})` },
    { key: 'left_inactive', label: `Left / Completed (${leftInactiveCount})` },
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginBottom: 10 }}
      contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 8 }}
    >
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            style={[styles.filterChip, active && styles.filterChipActive]}
            onPress={() => onChange(opt.key)}
          >
            <Text style={[styles.filterChipText, active && styles.filterChipTextActive]} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function StudentsFilterModal({
  visible,
  tab,
  leftFilter,
  modeFilter,
  classFilter,
  classOptions,
  onChangeLeftFilter,
  onChangeMode,
  onChangeClass,
  onReset,
  onClose,
}: {
  visible: boolean;
  tab: StudentTab;
  leftFilter: LeftFilter;
  modeFilter: ModeFilter;
  classFilter: string;
  classOptions: string[];
  onChangeLeftFilter: (next: LeftFilter) => void;
  onChangeMode: (next: ModeFilter) => void;
  onChangeClass: (next: string) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const modeOptions: { label: string; value: ModeFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Smart Tracking', value: 'smart' },
    { label: 'Basic', value: 'basic' },
  ];
  const leftOptions: { label: string; value: LeftFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Demo Not Continued', value: 'demo_dropped' },
    { label: 'Left / Completed', value: 'left_inactive' },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalSheet} onPress={() => {}}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Filter Students</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Close color="#64748B" size={18} />
            </Pressable>
          </View>

          {tab === 'left'
            ? (
                <>
                  <Text style={styles.filterGroupLabel}>Inactive Reason</Text>
                  <View style={styles.filterChipRow}>
                    {leftOptions.map((opt) => {
                      const selected = leftFilter === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          style={[styles.filterChip, selected && styles.filterChipActive]}
                          onPress={() => onChangeLeftFilter(opt.value)}
                        >
                          <Text style={[styles.filterChipText, selected && styles.filterChipTextActive]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )
            : null}

          <Text style={styles.filterGroupLabel}>Tracking Mode</Text>
          <View style={styles.filterChipRow}>
            {modeOptions.map((opt) => {
              const selected = modeFilter === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  style={[styles.filterChip, selected && styles.filterChipActive]}
                  onPress={() => onChangeMode(opt.value)}
                >
                  <Text style={[styles.filterChipText, selected && styles.filterChipTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {classOptions.length > 1
            ? (
                <>
                  <Text style={styles.filterGroupLabel}>Class</Text>
                  <View style={styles.filterChipRow}>
                    {classOptions.map((cls) => {
                      const selected = classFilter === cls;
                      return (
                        <Pressable
                          key={cls}
                          style={[styles.filterChip, selected && styles.filterChipActive]}
                          onPress={() => onChangeClass(cls)}
                        >
                          <Text style={[styles.filterChipText, selected && styles.filterChipTextActive]}>
                            {cls === 'all' ? 'All Classes' : cls}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )
            : null}

          <View style={styles.modalFooter}>
            <Pressable style={styles.resetBtn} onPress={onReset}>
              <Text style={styles.resetBtnText}>Reset</Text>
            </Pressable>
            <Pressable style={styles.applyBtn} onPress={onClose}>
              <Text style={styles.applyBtnText}>Apply</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function matchesSearch(parts: (string | undefined)[], normalizedQuery: string) {
  if (!normalizedQuery)
    return true;
  return parts.filter(Boolean).join(' ').toLowerCase().includes(normalizedQuery);
}

function isDemoDroppedM2(item: TeacherDemoRequest): boolean {
  return (item.status === 'declined' || item.status === 'cancelled') && item.bookingStatus !== 'confirmed';
}

function useFilteredStudents({
  tab,
  leftFilter,
  query,
  modeFilter,
  classFilter,
  saasEnabled,
  model2Students,
  model2Left,
  allocations,
}: {
  tab: StudentTab;
  leftFilter: LeftFilter;
  query: string;
  modeFilter: ModeFilter;
  classFilter: string;
  saasEnabled?: boolean;
  model2Students: TeacherDemoRequest[];
  model2Left: TeacherDemoRequest[];
  allocations: Allocation[];
}) {
  const activeAllocations = React.useMemo(() => allocations.filter(a => a.status === 'accepted' || a.status === 'active'), [allocations]);
  const leftAllocations = React.useMemo(() => allocations.filter(a => ['completed', 'rejected', 'cancelled'].includes(a.status)), [allocations]);
  const normalizedQuery = query.trim().toLowerCase();
  const matchesMode = (isSmart: boolean) =>
    modeFilter === 'all' || (modeFilter === 'smart' ? isSmart : !isSmart);

  const classOptions = React.useMemo(() => {
    const classes = new Set<string>();
    model2Students.forEach(m2 => m2.requirement?.studentClass && classes.add(m2.requirement.studentClass.trim()));
    model2Left.forEach(m2 => m2.requirement?.studentClass && classes.add(m2.requirement.studentClass.trim()));
    allocations.forEach(a => a.student?.studentClass && classes.add(a.student.studentClass.trim()));
    return ['all', ...Array.from(classes).sort()];
  }, [allocations, model2Students, model2Left]);

  const demoDroppedM2 = model2Left.filter(isDemoDroppedM2);
  const completedOrLeftM2 = model2Left.filter(i => !isDemoDroppedM2(i));

  const visibleModel2 = tab === 'active'
    ? model2Students.filter((item) => {
        const isSmart = item.trackingMode ? item.trackingMode === 'smart' : Boolean(item.smartTrackingEnabled);
        if (!matchesMode(isSmart))
          return false;
        if (classFilter !== 'all' && (item.requirement?.studentClass ?? '').trim() !== classFilter)
          return false;
        return matchesSearch(
          [item.requirement?.name, item.requirement?.locality, item.requirement?.studentClass, item.requirement?.board, item.subjects],
          normalizedQuery,
        );
      })
    : (leftFilter === 'demo_dropped' ? demoDroppedM2 : leftFilter === 'left_inactive' ? completedOrLeftM2 : model2Left).filter((item) => {
        const isSmart = item.trackingMode ? item.trackingMode === 'smart' : Boolean(item.smartTrackingEnabled);
        if (!matchesMode(isSmart))
          return false;
        if (classFilter !== 'all' && (item.requirement?.studentClass ?? '').trim() !== classFilter)
          return false;
        return matchesSearch(
          [item.requirement?.name, item.requirement?.locality, item.requirement?.studentClass, item.requirement?.board, item.subjects],
          normalizedQuery,
        );
      });

  const visibleAllocations = (tab === 'active' ? activeAllocations : leftAllocations).filter((a) => {
    if (tab === 'left' && leftFilter === 'demo_dropped')
      return false;
    if (!matchesMode(Boolean(saasEnabled)))
      return false;
    if (classFilter !== 'all' && (a.student?.studentClass ?? '').trim() !== classFilter)
      return false;
    return matchesSearch([a.student?.name, a.student?.locality, a.student?.studentClass, a.subject], normalizedQuery);
  });

  const smartM2Count = model2Students.filter(
    item => item.trackingMode ? item.trackingMode === 'smart' : Boolean(item.smartTrackingEnabled),
  ).length;
  const baseM2Count = model2Students.length - smartM2Count;
  const smartM1Count = saasEnabled ? activeAllocations.length : 0;
  const baseM1Count = saasEnabled ? 0 : activeAllocations.length;

  return {
    activeCount: activeAllocations.length + model2Students.length,
    smartCount: smartM2Count + smartM1Count,
    baseCount: baseM2Count + baseM1Count,
    leftCount: leftAllocations.length + model2Left.length,
    demoDroppedCount: demoDroppedM2.length,
    leftInactiveCount: leftAllocations.length + completedOrLeftM2.length,
    classOptions,
    visibleModel2,
    visibleAllocations,
    isFiltered: normalizedQuery.length > 0 || modeFilter !== 'all' || classFilter !== 'all' || (tab === 'left' && leftFilter !== 'all'),
  };
}

/** "My Students": compact summary cards, Active / Left segmented toggle, search & filter. */
export function TasksScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const q = useMyAllocations();
  const [tab, setTab] = React.useState<StudentTab>('active');
  const [leftFilter, setLeftFilter] = React.useState<LeftFilter>('all');
  const [query, setQuery] = React.useState('');
  const [modeFilter, setModeFilter] = React.useState<ModeFilter>('all');
  const [classFilter, setClassFilter] = React.useState<string>('all');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [saasEnabled, setSaasEnabled] = React.useState<boolean | undefined>(undefined);
  const [model2Students, setModel2Students] = React.useState<TeacherDemoRequest[]>([]);
  const [model2Left, setModel2Left] = React.useState<TeacherDemoRequest[]>([]);
  const [m2Loading, setM2Loading] = React.useState(true);

  const loadModel2 = React.useCallback(async () => {
    try {
      const { data } = await client.get<{ requests: TeacherDemoRequest[] }>('/api/teachers/me/demo-requests');
      const all = data.requests ?? [];
      setModel2Students(all.filter(r => r.bookingStatus === 'confirmed' && r.status !== 'declined' && r.status !== 'cancelled'));
      setModel2Left(all.filter(r => r.status === 'declined' || r.status === 'cancelled'));
    }
    catch {
      setModel2Students([]);
      setModel2Left([]);
    }
    finally {
      setM2Loading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchTeacherOnboarding().then(p => setSaasEnabled(Boolean(p?.saasOptIn))).catch(() => setSaasEnabled(false));
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void loadModel2();
    }, [loadModel2]),
  );

  const allocations = React.useMemo(() => q.data?.docs ?? [], [q.data?.docs]);
  const data = useFilteredStudents({ tab, leftFilter, query, modeFilter, classFilter, saasEnabled, model2Students, model2Left, allocations });
  const isEmpty = data.visibleAllocations.length === 0 && data.visibleModel2.length === 0;
  const emptyTitle = isEmpty && data.isFiltered ? 'No matching students' : (tab === 'active' ? 'No active students' : 'No left or inactive students');
  const emptyMessage = isEmpty && data.isFiltered
    ? 'Try changing your search or clearing filters.'
    : (tab === 'active' ? 'Confirmed students appear here automatically.' : 'Completed, rejected, or demo-dropped students will show up here.');

  return (
    <Screen
      title="My Students"
      subtitle="Active students & allocations"
      refreshing={q.isRefetching}
      onRefresh={() => {
        void q.refetch();
        void loadModel2();
      }}
      bottomInset={insets.bottom + 70}
    >
      <StudentsStatsRow activeCount={data.activeCount} smartCount={data.smartCount} baseCount={data.baseCount} />
      <StudentsSegmentTabs tab={tab} activeCount={data.activeCount} leftCount={data.leftCount} onChange={setTab} />
      <StudentsSearchBar query={query} hasActiveFilter={modeFilter !== 'all' || classFilter !== 'all' || (tab === 'left' && leftFilter !== 'all')} onChangeQuery={setQuery} onOpenFilter={() => setFilterOpen(true)} />
      {tab === 'left'
        ? (
            <LeftReasonChips
              value={leftFilter}
              allCount={data.leftCount}
              demoDroppedCount={data.demoDroppedCount}
              leftInactiveCount={data.leftInactiveCount}
              onChange={setLeftFilter}
            />
          )
        : null}
      <QueryState
        isLoading={q.isLoading && m2Loading}
        error={data.visibleModel2.length === 0 && q.isError ? getErrorMessage(q.error) : null}
        onRetry={() => {
          void q.refetch();
          void loadModel2();
        }}
        isEmpty={isEmpty}
        emptyTitle={emptyTitle}
        emptyMessage={emptyMessage}
      >
        {data.visibleModel2.map(item => (
          <ConfirmedModel2StudentCard
            key={`m2-${item.id}`}
            item={item}
            saasEnabled={saasEnabled}
            onPress={() => router.push((tab === 'active' ? `/(app)/tracking/${item.id}` : `/request/${item.id}`) as any)}
          />
        ))}
        {data.visibleAllocations.map(a => (
          <AllocationCard key={`m1-${a.id}`} item={a} saasEnabled={saasEnabled} onPress={() => router.push(`/teacher-student/${a.id}` as any)} onQuickAction={() => router.push(`/teacher-student/${a.id}` as any)} />
        ))}
      </QueryState>
      <StudentsFilterModal
        visible={filterOpen}
        tab={tab}
        leftFilter={leftFilter}
        modeFilter={modeFilter}
        classFilter={classFilter}
        classOptions={data.classOptions}
        onChangeLeftFilter={setLeftFilter}
        onChangeMode={setModeFilter}
        onChangeClass={setClassFilter}
        onReset={() => {
          setLeftFilter('all');
          setModeFilter('all');
          setClassFilter('all');
        }}
        onClose={() => setFilterOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 11,
    justifyContent: 'space-between',
    gap: 5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statIconBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 26,
    flexShrink: 1,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    flexShrink: 0,
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
    flexShrink: 1,
  },

  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 3,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#0F766E',
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0F766E',
  },
  filterDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#0F766E',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  filterGroupLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginTop: 4,
  },
  filterChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  filterChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  resetBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  applyBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  m2Card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 11,
    marginBottom: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.995 }],
  },
  m2Top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  m2Avatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#101D36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  m2AvatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  m2Identity: {
    flex: 1,
    gap: 2,
  },
  m2Name: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  m2Meta: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  activeBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16A34A',
  },
  activeText: {
    color: '#15803D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  m2InfoGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  m2InfoLeft: {
    flex: 1,
    gap: 5,
  },
  m2InfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  m2InfoText: {
    fontSize: 12.5,
    color: '#334155',
    fontWeight: '500',
    flexShrink: 1,
  },
  m2FeeBox: {
    alignItems: 'flex-end',
    paddingLeft: 10,
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  m2FeeLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  m2FeeValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F766E',
    marginTop: 1,
  },
  m2Footer: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  modeSmart: { backgroundColor: '#CCFBF1' },
  modeBasic: { backgroundColor: '#F1F5F9' },
  modeDot: { width: 5, height: 5, borderRadius: 2.5 },
  modeDotSmart: { backgroundColor: '#0F766E' },
  modeDotBasic: { backgroundColor: '#64748B' },
  modeText: { fontSize: 10.5, fontWeight: '700' },
  modeTextSmart: { color: '#0F766E' },
  modeTextBasic: { color: '#475569' },
  m2ModeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  reqBadgeParent: { backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  reqBadgeParentText: { fontSize: 10.5, fontWeight: '800', color: '#B45309' },
  reqBadgeSent: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  reqBadgeSentText: { fontSize: 10.5, fontWeight: '700', color: '#1D4ED8' },
  m2ActionWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  m2ActionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F766E',
  },
});
