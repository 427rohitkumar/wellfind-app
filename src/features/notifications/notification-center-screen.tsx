import type { AppNotification } from './api';
import { useRouter } from 'expo-router';
import * as React from 'react';

import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Bell, CheckCircle, ClipboardList, Close, Users, Wallet } from '@/components/ui/icons';
import { COLORS, QueryState, Screen } from '@/components/wf';
import { useAuthStore } from '@/features/auth/use-auth-store';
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

function TypeIcon({ type }: { type: string }) {
  const props = { color: COLORS.teal, size: 20 };
  if (type.startsWith('payment') || type.startsWith('payout'))
    return <Wallet {...props} />;
  if (type.startsWith('allocation') || type.startsWith('student'))
    return <Users {...props} />;
  if (type.startsWith('application') || type.startsWith('teacher'))
    return <ClipboardList {...props} />;
  if (type.startsWith('account'))
    return <CheckCircle {...props} />;
  return <Bell {...props} color={COLORS.teal} />;
}

export function NotificationCenterScreen() {
  const router = useRouter();
  const user = useAuthStore.use.user();
  const list = useNotifications();
  const markRead = useMarkRead();
  const clearAll = useClearAllNotifications();
  const remove = useDeleteNotification();

  const items = React.useMemo(() => list.data?.pages.flatMap(p => p.notifications) ?? [], [list.data]);

  const confirmClearAll = () => {
    Alert.alert('Clear all notifications?', 'This removes every notification from your list.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: () => clearAll.mutate() },
    ]);
  };

  const open = (n: AppNotification) => {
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
            <Pressable onPress={confirmClearAll} disabled={clearAll.isPending} style={s.clearAll} accessibilityRole="button" accessibilityLabel="Clear all notifications">
              <Text style={s.clearAllText}>{clearAll.isPending ? 'Clearing…' : 'Clear all'}</Text>
            </Pressable>
          )}
          refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => list.refetch()} tintColor={COLORS.teal} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage)
              list.fetchNextPage();
          }}
          ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={COLORS.teal} style={s.footer} /> : null}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => open(item)}
              style={[s.row, !item.read && s.rowUnread]}
              accessibilityRole="button"
              accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}. ${item.body}`}
            >
              <View style={s.icon}><TypeIcon type={item.type} /></View>
              <View style={s.text}>
                <View style={s.titleRow}>
                  <Text style={[s.title, !item.read && s.titleUnread]} numberOfLines={1}>{item.title}</Text>
                  {!item.read ? <View style={s.dot} testID="unread-dot" /> : null}
                </View>
                <Text style={s.body} numberOfLines={3}>{item.body}</Text>
                <Text style={s.time}>{timeAgo(item.createdAt)}</Text>
              </View>
              <Pressable onPress={() => remove.mutate(item.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Delete notification">
                <Close color={COLORS.muted} width={16} height={16} />
              </Pressable>
            </Pressable>
          )}
        />
      </QueryState>
    </Screen>
  );
}

const s = StyleSheet.create({
  listContent: { padding: 16, gap: 10 },
  clearAll: { alignSelf: 'flex-end', paddingVertical: 4, marginBottom: 4 },
  clearAllText: { color: COLORS.teal, fontWeight: '600', fontSize: 13 },
  footer: { marginVertical: 16 },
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
