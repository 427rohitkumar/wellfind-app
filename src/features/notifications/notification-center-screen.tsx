import type { AppNotification } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';

import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  PanResponder,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Bell, CheckCircle, ClipboardList, Close, Users, Wallet } from '@/components/ui/icons';
import { COLORS, QueryState, Screen } from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { getDefaultTeacherAvatar } from '@/features/teacher/teacher-avatar';
import { getErrorMessage } from '@/lib/api/client';
import { useClearAllNotifications, useDeleteNotification, useMarkRead, useNotifications } from './api';
import { resolveNotificationRoute } from './navigation';

export function timeAgo(iso: string, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60)
    return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60)
    return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24)
    return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7)
    return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function isProfileNotification(n: AppNotification): boolean {
  const t = n.type.toLowerCase();
  return t.includes('demo')
    || t.includes('booking')
    || t.includes('request')
    || t.includes('tuition')
    || t.includes('fee_confirmed')
    || n.entityType === 'demo-requests';
}

function NotificationLeading({ item, role }: { item: AppNotification; role?: string }) {
  if (isProfileNotification(item)) {
    const isParentSide = role === 'student';
    const hay = `${item.title} ${item.body}`.toLowerCase();
    const imgSource = isParentSide
      ? getDefaultTeacherAvatar()
      : hay.includes('student') && !hay.includes('parent')
        ? require('../../../assets/student-with-book.png')
        : require('../../../assets/parents-with-child.png');
    return <Image source={imgSource} style={s.avatarImg} />;
  }

  const props = { color: COLORS.teal, size: 20 };
  const iconNode = item.type.startsWith('payment') || item.type.startsWith('payout')
    ? <Wallet {...props} />
    : item.type.startsWith('allocation') || item.type.startsWith('student')
      ? <Users {...props} />
      : item.type.startsWith('application') || item.type.startsWith('teacher')
        ? <ClipboardList {...props} />
        : item.type.startsWith('account')
          ? <CheckCircle {...props} />
          : <Bell {...props} color={COLORS.teal} />;

  return <View style={s.icon}>{iconNode}</View>;
}

function SwipeableNotificationRow({
  item,
  role,
  onOpen,
  onDelete,
}: {
  item: AppNotification;
  role?: string;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const translateX = React.useRef(new Animated.Value(0)).current;

  const panResponder = React.useMemo(
    () => PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => {
        translateX.setValue(g.dx);
      },
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > 95) {
          Animated.timing(translateX, {
            toValue: g.dx > 0 ? 420 : -420,
            duration: 180,
            useNativeDriver: true,
          }).start(() => onDelete());
        }
        else {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
    [onDelete, translateX],
  );

  return (
    <View style={s.swipeWrap}>
      <View style={s.swipeBg}>
        <Text style={s.swipeBgText}>Clear</Text>
      </View>
      <Animated.View style={{ transform: [{ translateX }] }} {...panResponder.panHandlers}>
        <Pressable
          onPress={onOpen}
          style={[s.row, !item.read && s.rowUnread]}
          accessibilityRole="button"
          accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}. ${item.body}`}
        >
          <NotificationLeading item={item} role={role} />
          <View style={s.text}>
            <View style={s.titleRow}>
              <Text style={[s.title, !item.read && s.titleUnread]} numberOfLines={1}>{item.title}</Text>
              {!item.read ? <View style={s.dot} testID="unread-dot" /> : null}
            </View>
            <Text style={s.body} numberOfLines={3}>{item.body}</Text>
            <Text style={s.time}>{timeAgo(item.createdAt)}</Text>
          </View>
          <Pressable onPress={onDelete} hitSlop={10} accessibilityRole="button" accessibilityLabel="Delete notification">
            <Close color={COLORS.muted} width={16} height={16} />
          </Pressable>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const MOCK_PREVIEW_NOTIFICATIONS: AppNotification[] = [
  {
    id: -101,
    type: 'demo_request_created',
    title: 'New Demo Request',
    body: 'Manav (Parent) requested a free demo for Class 4 CBSE in Digha Ghat.',
    entityType: 'demo-requests',
    entityId: '1',
    screen: '/request/1',
    read: false,
    readAt: null,
    createdAt: new Date(Date.now() - 12 * 60_000).toISOString(),
  },
  {
    id: -102,
    type: 'parent_fee_confirmed',
    title: 'Monthly Fee Confirmed!',
    body: 'Shubham Raj (Student) confirmed the agreed monthly fee of ₹3,500/month.',
    entityType: 'demo-requests',
    entityId: '2',
    screen: '/request/2',
    read: false,
    readAt: null,
    createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  },
  {
    id: -103,
    type: 'tuition_booking_requested',
    title: 'Parent Wants to Confirm Classes!',
    body: 'Priya Sharma booked you after the demo call. Tap to set final fee & confirm.',
    entityType: 'demo-requests',
    entityId: '3',
    screen: '/request/3',
    read: true,
    readAt: new Date(Date.now() - 5 * 3_600_000).toISOString(),
    createdAt: new Date(Date.now() - 6 * 3_600_000).toISOString(),
  },
  {
    id: -104,
    type: 'payment_received',
    title: 'Plan Activated',
    body: 'Your 3-month visibility plan is now live on the parent map.',
    entityType: 'payments',
    entityId: null,
    screen: null,
    read: true,
    readAt: new Date(Date.now() - 86_400_000).toISOString(),
    createdAt: new Date(Date.now() - 86_400_000).toISOString(),
  },
];

export function NotificationCenterScreen() {
  const router = useRouter();
  const user = useAuthStore.use.user();
  const list = useNotifications();
  const markRead = useMarkRead();
  const clearAll = useClearAllNotifications();
  const remove = useDeleteNotification();
  const [previewItems, setPreviewItems] = React.useState<AppNotification[]>([]);

  const realItems = React.useMemo(() => list.data?.pages.flatMap(p => p.notifications) ?? [], [list.data]);
  const isPreviewMode = realItems.length === 0 && previewItems.length > 0;
  const items = isPreviewMode ? previewItems : realItems;

  const confirmClearAll = () => {
    if (isPreviewMode) {
      setPreviewItems([]);
      return;
    }
    clearAll.mutate();
  };

  const handleDelete = (id: number) => {
    if (isPreviewMode)
      setPreviewItems(prev => prev.filter(n => n.id !== id));
    else
      remove.mutate(id);
  };

  const open = (n: AppNotification) => {
    if (isPreviewMode) {
      setPreviewItems(prev => prev.map(x => (x.id === n.id ? { ...x, read: true } : x)));
      return;
    }
    if (!n.read)
      markRead.mutate(n.id);
    const route = resolveNotificationRoute(n, user);
    if (route !== '/notifications')
      router.push(route as never);
  };

  return (
    <Screen title="Notifications" onBack={() => router.back()} showActions={false} scroll={false}>
      <QueryState
        isLoading={list.isLoading}
        error={list.isError ? getErrorMessage(list.error) : null}
        onRetry={() => list.refetch()}
        isEmpty={items.length === 0}
        emptyTitle="No notifications yet"
        emptyMessage="Updates about enquiries, allocations and payments will appear here."
      >
        <FlatList
          data={items}
          keyExtractor={n => String(n.id)}
          contentContainerStyle={s.listContent}
          ListHeaderComponent={(
            <View style={s.headerBar}>
              {isPreviewMode ? <Text style={s.previewTag}>Sample Preview (swipe to clear)</Text> : <View />}
              <Pressable onPress={confirmClearAll} disabled={clearAll.isPending} style={s.clearAll} accessibilityRole="button" accessibilityLabel="Clear all notifications">
                <Text style={s.clearAllText}>{clearAll.isPending ? 'Clearing…' : 'Clear all'}</Text>
              </Pressable>
            </View>
          )}
          refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => list.refetch()} tintColor={COLORS.teal} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!isPreviewMode && list.hasNextPage && !list.isFetchingNextPage)
              list.fetchNextPage();
          }}
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={COLORS.teal} style={s.footer} /> : null}
          renderItem={({ item }) => (
            <SwipeableNotificationRow
              item={item}
              role={user?.role}
              onOpen={() => open(item)}
              onDelete={() => handleDelete(item.id)}
            />
          )}
        />
      </QueryState>
      {!list.isLoading && !list.isError && items.length === 0
        ? (
            <Pressable style={s.previewBtn} onPress={() => setPreviewItems(MOCK_PREVIEW_NOTIFICATIONS)}>
              <Text style={s.previewBtnText}>Preview sample notifications</Text>
            </Pressable>
          )
        : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  listContent: { padding: 16, gap: 10 },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  previewTag: { fontSize: 11.5, fontWeight: '700', color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  previewBtn: { alignSelf: 'center', marginBottom: 28, backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#5EEAD4', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  previewBtnText: { color: '#0F766E', fontSize: 12.5, fontWeight: '800' },
  clearAll: { alignSelf: 'flex-end', paddingVertical: 4 },
  clearAllText: { color: COLORS.teal, fontWeight: '600', fontSize: 13 },
  footer: { marginVertical: 16 },
  swipeWrap: { position: 'relative', borderRadius: 14, overflow: 'hidden' },
  swipeBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
  },
  swipeBgText: { color: '#DC2626', fontSize: 12.5, fontWeight: '800' },
  avatarImg: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: COLORS.card, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, padding: 14 },
  rowUnread: { backgroundColor: '#F0FDFA', borderColor: '#99F6E4' },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#CCFBF1', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1, color: COLORS.text, fontSize: 14, fontWeight: '500' },
  titleUnread: { fontWeight: '700' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.teal },
  body: { color: COLORS.muted, fontSize: 13 },
  time: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
});
