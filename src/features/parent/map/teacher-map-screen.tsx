/* eslint-disable max-lines-per-function */
import type { DemoRequestItem, MapTeacherItem, OsrmRouteInfo, TeacherMapResponse } from './api';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as React from 'react';
import {
  ActivityIndicator,
  Animated,
  LayoutAnimation,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  UIManager,
  useWindowDimensions,
  View,
} from 'react-native';
import { showMessage } from 'react-native-flash-message';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bell } from '@/components/ui/icons';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { fetchParentRequirement } from '@/features/parent/onboarding/api';
import { getErrorMessage } from '@/lib/api/client';
import { getItem } from '@/lib/storage';
import { createParentDemoRequest, fetchOsrmRoute, fetchParentDemoRequests, fetchTeacherMap } from './api';
import { InteractiveStreetMap } from './components/interactive-street-map';
import { MatchedTeacherCard } from './components/matched-teacher-card';
import { TeacherPreviewModal } from './components/teacher-preview-modal';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const RADIUS_STEPS = [1, 1.5, 2, 3];
const COLLAPSED_SHEET_HEIGHT = 142;

type QuickFilter = 'all' | 'match' | 'saas' | 'female' | 'male';
const BASE_FILTERS: Array<{ key: QuickFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'match', label: '★ Exact' },
];
const MORE_FILTERS: Array<{ key: QuickFilter; label: string }> = [
  { key: 'saas', label: 'Smart Tracking' },
  { key: 'female', label: 'Female' },
  { key: 'male', label: 'Male' },
];

function MapFilterBar({
  radiusKm,
  quickFilter,
  onSelectRadius,
  onSelectFilter,
}: {
  radiusKm: number;
  quickFilter: QuickFilter;
  onSelectRadius: (r: number) => void;
  onSelectFilter: (f: QuickFilter) => void;
}) {
  const [radiusOpen, setRadiusOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const activeMore = MORE_FILTERS.find(f => f.key === quickFilter);

  const animate = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

  const toggleRadius = () => {
    animate();
    setRadiusOpen(v => !v);
    setMoreOpen(false);
  };

  const toggleMore = () => {
    animate();
    setMoreOpen(v => !v);
    setRadiusOpen(false);
  };

  return (
    <View style={styles.floatingTopBar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.radiusScroll}>
        {radiusOpen
          ? (
              <View style={styles.groupTrack}>
                {RADIUS_STEPS.map((r) => {
                  const active = radiusKm === r;
                  return (
                    <Pressable
                      key={r}
                      style={[styles.groupItem, active && styles.radiusChipActive]}
                      onPress={() => {
                        animate();
                        onSelectRadius(r);
                        setRadiusOpen(false);
                      }}
                    >
                      <Text style={[styles.radiusChipText, active && styles.radiusChipTextActive]}>{`${r} km`}</Text>
                    </Pressable>
                  );
                })}
                <Pressable style={styles.groupClose} onPress={toggleRadius}>
                  <Text style={styles.groupCloseText}>×</Text>
                </Pressable>
              </View>
            )
          : (
              <Pressable style={[styles.radiusChip, styles.radiusChipActive]} onPress={toggleRadius}>
                <Text style={styles.radiusChipTextActive}>{`${radiusKm} km ▾`}</Text>
              </Pressable>
            )}

        <View style={styles.chipDivider} />

        {BASE_FILTERS.map((f) => {
          const active = quickFilter === f.key;
          return (
            <Pressable
              key={f.key}
              style={[styles.radiusChip, active && styles.filterChipActive]}
              onPress={() => {
                animate();
                onSelectFilter(f.key);
                setMoreOpen(false);
              }}
            >
              <Text style={[styles.radiusChipText, active && styles.radiusChipTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}

        {moreOpen
          ? (
              <View style={styles.groupTrack}>
                {MORE_FILTERS.map((f) => {
                  const active = quickFilter === f.key;
                  return (
                    <Pressable
                      key={f.key}
                      style={[styles.groupItem, active && styles.filterChipActive]}
                      onPress={() => {
                        animate();
                        onSelectFilter(f.key);
                        setMoreOpen(false);
                      }}
                    >
                      <Text style={[styles.radiusChipText, active && styles.radiusChipTextActive]}>{f.label}</Text>
                    </Pressable>
                  );
                })}
                <Pressable style={styles.groupClose} onPress={toggleMore}>
                  <Text style={styles.groupCloseText}>×</Text>
                </Pressable>
              </View>
            )
          : (
              <Pressable style={[styles.radiusChip, activeMore && styles.filterChipActive]} onPress={toggleMore}>
                <Text style={[styles.radiusChipText, activeMore && styles.radiusChipTextActive]}>
                  {activeMore ? `${activeMore.label} ▾` : 'More ▾'}
                </Text>
              </Pressable>
            )}
      </ScrollView>
    </View>
  );
}

export function TeacherMapScreen() {
  const router = useRouter();
  const { height: windowHeight } = useWindowDimensions();
  const expandedSheetHeight = Math.max(280, Math.round(windowHeight * 0.5));
  const user = useAuthStore.use.user();
  const [radiusKm, setRadiusKm] = React.useState(2);
  const [quickFilter, setQuickFilter] = React.useState<QuickFilter>('all');
  const [loading, setLoading] = React.useState(true);
  const [data, setData] = React.useState<TeacherMapResponse | null>(null);
  const [requests, setRequests] = React.useState<DemoRequestItem[]>([]);
  const [requestingId, setRequestingId] = React.useState<number | null>(null);
  const [selected, setSelected] = React.useState<MapTeacherItem | null>(null);
  const [previewTeacher, setPreviewTeacher] = React.useState<MapTeacherItem | null>(null);
  const [bulkIds, setBulkIds] = React.useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [sheetExpanded, setSheetExpanded] = React.useState(false);
  const sheetHeightAnim = React.useRef(new Animated.Value(COLLAPSED_SHEET_HEIGHT)).current;
  const sheetExpandedRef = React.useRef(false);

  const setSheetState = React.useCallback((expand: boolean) => {
    sheetExpandedRef.current = expand;
    setSheetExpanded(expand);
    Animated.spring(sheetHeightAnim, {
      toValue: expand ? expandedSheetHeight : COLLAPSED_SHEET_HEIGHT,
      useNativeDriver: false,
      bounciness: 3,
    }).start();
  }, [expandedSheetHeight, sheetHeightAnim]);

  const panResponder = React.useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
      onPanResponderMove: (_, g) => {
        const base = sheetExpandedRef.current ? expandedSheetHeight : COLLAPSED_SHEET_HEIGHT;
        const next = Math.min(expandedSheetHeight + 24, Math.max(COLLAPSED_SHEET_HEIGHT - 12, base - g.dy));
        sheetHeightAnim.setValue(next);
      },
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dy) < 8) {
          setSheetState(!sheetExpandedRef.current);
          return;
        }
        if (g.dy < -28)
          setSheetState(true);
        else if (g.dy > 28)
          setSheetState(false);
        else
          setSheetState(sheetExpandedRef.current);
      },
    }),
    [expandedSheetHeight, setSheetState, sheetHeightAnim],
  );
  const [routeInfo, setRouteInfo] = React.useState<OsrmRouteInfo | null>(null);
  const [lookingFor, setLookingFor] = React.useState<'child' | 'self'>(user?.lookingFor || 'child');
  const avatarKey = user?.id ? `parent_avatar_uri_${user.id}` : null;
  const [avatarUri, setAvatarUri] = React.useState<string | null>(() => (avatarKey ? getItem<string>(avatarKey) : null));

  useFocusEffect(
    React.useCallback(() => {
      setAvatarUri(avatarKey ? getItem<string>(avatarKey) : null);
      fetchParentRequirement()
        .then((req) => {
          if (req?.lookingFor)
            setLookingFor(req.lookingFor);
        })
        .catch(() => undefined);
      fetchParentDemoRequests()
        .then(setRequests)
        .catch(() => undefined);
    }, [avatarKey]),
  );

  React.useEffect(() => {
    if (!data?.center || !selected) {
      setRouteInfo(null);
      return;
    }
    let active = true;
    fetchOsrmRoute({
      fromLat: selected.latitude,
      fromLng: selected.longitude,
      toLat: data.center.latitude,
      toLng: data.center.longitude,
    })
      .then((info) => {
        if (active)
          setRouteInfo(info);
      })
      .catch(() => {
        if (active)
          setRouteInfo(null);
      });
    return () => {
      active = false;
    };
  }, [data?.center, selected]);

  const loadMap = React.useCallback(async (r: number) => {
    setLoading(true);
    try {
      const [res, reqs] = await Promise.all([
        fetchTeacherMap(r),
        fetchParentDemoRequests().catch(() => [] as DemoRequestItem[]),
      ]);
      setData(res);
      setRequests(reqs);
      setSelected(res.teachers[0] ?? null);
    }
    catch {
      setData(null);
    }
    finally {
      setLoading(false);
    }
  }, []);

  const handleRequestDemo = async (teacherId: number, trackingMode: 'basic' | 'smart' = 'basic') => {
    setRequestingId(teacherId);
    try {
      const res = await createParentDemoRequest({ teacherId, trackingMode });
      showMessage({ message: res.message, type: 'success' });
      const reqs = await fetchParentDemoRequests().catch(() => [] as DemoRequestItem[]);
      setRequests(reqs);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setRequestingId(null);
    }
  };

  const requestForTeacher = (teacherId: number) =>
    requests.find((r) => {
      const tid = typeof r.teacher === 'object' ? r.teacher?.id : r.teacher;
      return tid === teacherId && (r.status === 'pending' || r.status === 'accepted');
    });

  const _toggleBulkId = (teacherId: number) => {
    setBulkIds(prev => (prev.includes(teacherId) ? prev.filter(id => id !== teacherId) : [...prev, teacherId]));
  };

  const handleBulkSend = async () => {
    if (bulkIds.length === 0)
      return;
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(
        bulkIds.map(teacherId => createParentDemoRequest({ teacherId })),
      );
      const okCount = results.filter(r => r.status === 'fulfilled').length;
      if (okCount > 0) {
        showMessage({
          message: `Demo request sent to ${okCount} teacher${okCount > 1 ? 's' : ''}!`,
          type: 'success',
        });
      }
      setBulkIds([]);
      const reqs = await fetchParentDemoRequests().catch(() => [] as DemoRequestItem[]);
      setRequests(reqs);
    }
    catch (error) {
      showMessage({ message: getErrorMessage(error), type: 'danger' });
    }
    finally {
      setBulkBusy(false);
    }
  };

  React.useEffect(() => {
    void loadMap(radiusKm);
  }, [radiusKm, loadMap]);

  const filteredTeachers = React.useMemo(() => {
    const list = data?.teachers ?? [];
    if (quickFilter === 'match')
      return list.filter(t => t.isExactMatch);
    if (quickFilter === 'saas')
      return list.filter(t => Boolean(t.saasOptIn));
    if (quickFilter === 'female')
      return list.filter(t => String(t.gender || '').toLowerCase() === 'female');
    if (quickFilter === 'male')
      return list.filter(t => String(t.gender || '').toLowerCase() === 'male');
    return list;
  }, [data?.teachers, quickFilter]);

  const activeSelected = React.useMemo(
    () => (selected && filteredTeachers.some(t => t.id === selected.id) ? selected : null),
    [selected, filteredTeachers],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="light" backgroundColor="#101D36" />
      <View style={styles.header}>
        <View style={styles.flexOne}>
          <Text style={styles.brand}>Student Portal</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {data?.center?.locality
              ? `Near ${data.center.locality} • ~${radiusKm} km by road`
              : `Within ~${radiusKm} km by road`}
          </Text>
        </View>
        <Pressable style={styles.bellBtn} onPress={() => router.push('/notifications')} hitSlop={8}>
          <Bell size={19} color="#E2E8F0" />
        </Pressable>
      </View>

      <View style={styles.contentWrap}>
        {loading
          ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#0D9488" />
                <Text style={styles.muted}>Finding verified teachers nearby...</Text>
              </View>
            )
          : !data?.center
              ? (
                  <View style={styles.emptyWrap}>
                    <View style={styles.emptyCard}>
                      <Text style={styles.emptyTitle}>Set Your Location & Requirement</Text>
                      <Text style={styles.emptySub}>
                        Complete your requirement in the Requirement tab with exact coordinates to view nearby teachers on the map.
                      </Text>
                    </View>
                  </View>
                )
              : (
                  <>
                    <View style={styles.mapStage}>
                      <InteractiveStreetMap
                        center={data.center}
                        radiusKm={radiusKm}
                        teachers={filteredTeachers}
                        selectedId={activeSelected?.id ?? null}
                        routeCoords={routeInfo?.routeCoords}
                        centerPinRole={lookingFor === 'self' ? 'student' : 'parent'}
                        centerAvatarUri={avatarUri}
                        fullBleed
                        onSelect={setSelected}
                      />

                      <MapFilterBar
                        radiusKm={radiusKm}
                        quickFilter={quickFilter}
                        onSelectRadius={setRadiusKm}
                        onSelectFilter={setQuickFilter}
                      />

                      <View style={styles.floatingLegend}>
                        <Text style={styles.legendItem}>★ Match</Text>
                        <Text style={[styles.legendItem, { color: '#16A34A' }]}>● Free</Text>
                        <Text style={[styles.legendItem, { color: '#CA8A04' }]}>● 1–2</Text>
                        <Text style={[styles.legendItem, { color: '#DC2626' }]}>● Full</Text>
                      </View>
                    </View>

                    <Animated.View
                      style={[
                        styles.bottomSheet,
                        data.teachers.length > 0 ? { height: sheetHeightAnim } : undefined,
                      ]}
                    >
                      <View {...panResponder.panHandlers}>
                        <View style={styles.sheetHandle} />
                        {filteredTeachers.length > 0
                          ? (
                              <View style={styles.sheetHeaderRow}>
                                <View style={styles.flexOne}>
                                  <Text style={styles.sheetTitle}>
                                    {`Top ${filteredTeachers.length} Matched Teacher${filteredTeachers.length > 1 ? 's' : ''}`}
                                  </Text>
                                  <Text style={styles.sheetSub} numberOfLines={1}>
                                    {sheetExpanded
                                      ? `Scroll to view all • Near ${data.center.locality || 'you'}`
                                      : `Drag up for all matches • Near ${data.center.locality || 'you'}`}
                                  </Text>
                                </View>
                                <View style={styles.bestMatchPill}>
                                  <Text style={styles.bestMatchText}>
                                    {sheetExpanded ? '▼ Collapse' : '▲ Best Match'}
                                  </Text>
                                </View>
                              </View>
                            )
                          : null}
                      </View>

                      {filteredTeachers.length > 0
                        ? (
                            <ScrollView
                              scrollEnabled={sheetExpanded}
                              showsVerticalScrollIndicator={sheetExpanded}
                              contentContainerStyle={styles.sheetBody}
                            >
                              {(sheetExpanded ? filteredTeachers : [activeSelected ?? filteredTeachers[0]]).map(t => (
                                <MatchedTeacherCard
                                  key={t.id}
                                  teacher={t}
                                  isSelected={activeSelected?.id === t.id}
                                  isBulkSelected={bulkIds.includes(t.id)}
                                  existingReq={requestForTeacher(t.id)}
                                  parentBudget={data.requirement?.budgetRange}
                                  onPress={() => {
                                    setSelected(t);
                                    setPreviewTeacher(t);
                                  }}
                                />
                              ))}
                            </ScrollView>
                          )
                        : (
                            <View style={styles.emptySheet}>
                              <Text style={styles.emptyTitle}>
                                {quickFilter === 'all' ? `No Live Teachers in ${radiusKm} km` : 'No Teachers Match This Filter'}
                              </Text>
                              <Text style={styles.emptySub}>
                                {quickFilter === 'all'
                                  ? 'Tap 3 km above or check back soon as new teachers join nearby.'
                                  : 'Tap "All" or increase the radius to see more nearby teachers.'}
                              </Text>
                            </View>
                          )}

                      {bulkIds.length > 0
                        ? (
                            <View style={styles.bulkBar}>
                              <Pressable style={styles.bulkClearBtn} onPress={() => setBulkIds([])}>
                                <Text style={styles.bulkClearText}>Clear</Text>
                              </Pressable>
                              <Pressable
                                style={[styles.bulkSendBtn, bulkBusy && styles.demoBtnDisabled]}
                                disabled={bulkBusy}
                                onPress={() => void handleBulkSend()}
                              >
                                <Text style={styles.bulkSendText}>
                                  {bulkBusy
                                    ? 'Sending...'
                                    : `Send Demo Request (${bulkIds.length})`}
                                </Text>
                              </Pressable>
                            </View>
                          )
                        : null}
                    </Animated.View>

                    <TeacherPreviewModal
                      teacher={previewTeacher}
                      existingReq={previewTeacher ? requestForTeacher(previewTeacher.id) : undefined}
                      busy={previewTeacher ? requestingId === previewTeacher.id : false}
                      onClose={() => setPreviewTeacher(null)}
                      onRequestDemo={(mode) => {
                        if (previewTeacher)
                          void handleRequestDemo(previewTeacher.id, mode);
                      }}
                      onViewProfile={() => {
                        const target = previewTeacher;
                        setPreviewTeacher(null);
                        if (target) {
                          router.push({
                            pathname: '/parent-teacher/[id]',
                            params: {
                              id: String(target.id),
                              teacherJson: JSON.stringify(target),
                            },
                          });
                        }
                      }}
                    />
                  </>
                )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#101D36' },
  contentWrap: { flex: 1, backgroundColor: '#E2E8F0' },
  flexOne: { flex: 1 },
  header: {
    backgroundColor: '#101D36',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  sub: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, backgroundColor: '#F8FAFC' },
  muted: { color: '#64748B', fontSize: 13 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: 18, backgroundColor: '#F8FAFC' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  mapStage: { flex: 1, position: 'relative' },
  floatingTopBar: { position: 'absolute', top: 12, left: 12, right: 12 },
  radiusScroll: { gap: 8 },
  radiusChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    elevation: 3,
  },
  radiusChipActive: { backgroundColor: '#0D9488', borderColor: '#0D9488' },
  filterChipActive: { backgroundColor: '#101D36', borderColor: '#101D36' },
  chipDivider: { width: 1, height: 22, backgroundColor: 'rgba(15, 23, 42, 0.2)', alignSelf: 'center', marginHorizontal: 2 },
  radiusChipText: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  radiusChipTextActive: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  groupTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    elevation: 4,
  },
  groupItem: {
    paddingHorizontal: 11,
    paddingVertical: 5.5,
    borderRadius: 999,
  },
  groupClose: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  groupCloseText: { fontSize: 15, fontWeight: '700', color: '#475569', lineHeight: 17 },
  floatingLegend: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    elevation: 3,
  },
  legendItem: { fontSize: 11, fontWeight: '700', color: '#334155' },
  bottomSheet: {
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 10,
    paddingHorizontal: 14,
    paddingBottom: 8,
    elevation: 10,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  sheetSub: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  bestMatchPill: {
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bestMatchText: { color: '#15803D', fontSize: 11, fontWeight: '800' },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetBody: { gap: 10, paddingBottom: 10 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 24, 46, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 8,
  },
  closeModalBtn: {
    marginTop: 8,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  closeModalText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  teacherPills: { gap: 8, paddingBottom: 4 },
  tPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  tPillActive: { borderColor: '#0D9488', backgroundColor: '#F0FDFA' },
  dot: { width: 9, height: 9, borderRadius: 999 },
  tPillText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  tPillTextActive: { color: '#0F766E' },
  detailCard: { gap: 4 },
  detailTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  teacherName: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  teacherMeta: { fontSize: 12, color: '#475569', marginTop: 2 },
  matchBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  matchBadgeText: { color: '#B45309', fontSize: 11, fontWeight: '800' },
  availText: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  detailLine: { fontSize: 13, color: '#334155' },
  demoBtn: { backgroundColor: '#0D9488', borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  demoBtnDisabled: { opacity: 0.6 },
  demoBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  requestedBanner: {
    backgroundColor: '#CCFBF1',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  requestedBannerText: { color: '#0F766E', fontSize: 13, fontWeight: '700' },
  emptySheet: { paddingVertical: 8, gap: 4 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 13, color: '#64748B', lineHeight: 19 },
  bulkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  bulkClearBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bulkClearText: { color: '#475569', fontSize: 12.5, fontWeight: '700' },
  bulkSendBtn: {
    flex: 1,
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  bulkSendText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
