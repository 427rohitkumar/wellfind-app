import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { client, unwrap } from '@/lib/api/client';
import { useQuery } from '@/lib/api/use-query';

export type AppNotification = {
  id: number;
  type: string;
  title: string;
  body: string;
  entityType: string | null;
  entityId: string | null;
  screen: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPage = {
  notifications: AppNotification[];
  page: number;
  limit: number;
  totalDocs: number;
  totalPages: number;
  hasNextPage: boolean;
};

const PAGE_SIZE = 20;

export const notificationKeys = {
  all: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
  list: ['notifications', 'list'] as const,
};

/** Number on the bell badge. Refreshed every minute, when the app returns to the foreground and when a push arrives. */
export function useUnreadCount(enabled = true) {
  return useQuery({
    queryKey: notificationKeys.unread,
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => unwrap<{ count: number }>((await client.get('/api/notifications/unread-count')).data).count,
  });
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: notificationKeys.list,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      unwrap<NotificationPage>((await client.get('/api/notifications', { params: { page: pageParam, limit: PAGE_SIZE } })).data),
    getNextPageParam: last => (last.hasNextPage ? last.page + 1 : undefined),
  });
}

function useInvalidateNotifications() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
}

export function useMarkRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async (id: number) => (await client.patch(`/api/notifications/${id}/read`)).data,
    onSettled: invalidate,
  });
}

export function useMarkAllRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async () => (await client.patch('/api/notifications/read-all')).data,
    onSettled: invalidate,
  });
}

export function useDeleteNotification() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async (id: number) => (await client.delete(`/api/notifications/${id}`)).data,
    onSettled: invalidate,
  });
}

export function useClearAllNotifications() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async () => (await client.delete('/api/notifications')).data,
    onSettled: invalidate,
  });
}
