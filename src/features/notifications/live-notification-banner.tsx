import type { NotificationTarget } from './navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import * as React from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, CheckCircle, ClipboardList, Close, Users, Wallet } from '@/components/ui/icons';
import { useAuthStore } from '@/features/auth/use-auth-store';
import { getDefaultTeacherAvatar } from '@/features/teacher/teacher-avatar';
import { client } from '@/lib/api/client';
import { notificationKeys } from './api';
import { resolveNotificationRoute } from './navigation';

export type LiveNotificationPayload = NotificationTarget & {
  key: string;
  title: string;
  body: string;
  type: string;
  entityType?: string | null;
  entityId?: string | null;
  screen?: string | null;
};

type CategoryTheme = {
  label: string;
  accent: string;
  softBg: string;
  border: string;
};

const AUTO_DISMISS_MS = 5000;

function getCategoryTheme(n: LiveNotificationPayload): CategoryTheme {
  const hay = `${n.type} ${n.title} ${n.body}`.toLowerCase();
  if (hay.includes('declined') || hay.includes('cancel') || hay.includes('reject'))
    return { label: 'DECLINED', accent: '#DC2626', softBg: '#FEE2E2', border: '#FCA5A5' };
  if (hay.includes('smart') || hay.includes('tracking'))
    return { label: 'SMART TRACKING', accent: '#0D9488', softBg: '#CCFBF1', border: '#5EEAD4' };
  if (hay.includes('payment') || hay.includes('payout') || hay.includes('fee'))
    return { label: 'PAYMENT', accent: '#D97706', softBg: '#FEF3C7', border: '#FCD34D' };
  if (hay.includes('demo') || hay.includes('request'))
    return { label: 'DEMO UPDATE', accent: '#0B69A3', softBg: '#DBEAFE', border: '#93C5FD' };
  if (hay.includes('tuition') || hay.includes('confirmed') || hay.includes('booking'))
    return { label: 'TUITION', accent: '#059669', softBg: '#D1FAE5', border: '#6EE7B7' };
  return { label: 'UPDATE', accent: '#0D9488', softBg: '#CCFBF1', border: '#99F6E4' };
}

function isProfileNotification(n: LiveNotificationPayload): boolean {
  const t = n.type.toLowerCase();
  return t.includes('demo')
    || t.includes('booking')
    || t.includes('request')
    || t.includes('tuition')
    || t.includes('fee_confirmed')
    || t.includes('smart')
    || n.entityType === 'demo-requests';
}

function BannerAvatar({
  item,
  role,
  theme,
}: {
  item: LiveNotificationPayload;
  role?: string;
  theme: CategoryTheme;
}) {
  const isParentSide = role === 'student';
  const hay = `${item.title} ${item.body}`.toLowerCase();
  const content = isProfileNotification(item)
    ? (
        <Image
          source={
            isParentSide
              ? getDefaultTeacherAvatar()
              : hay.includes('student') && !hay.includes('parent')
                ? require('../../../assets/student-with-book.png')
                : require('../../../assets/parents-with-child.png')
          }
          style={s.avatarImg}
        />
      )
    : (
        <View style={[s.iconCircle, { backgroundColor: theme.softBg }]}>
          {item.type.startsWith('payment') || item.type.startsWith('payout')
            ? <Wallet color={theme.accent} size={20} />
            : item.type.startsWith('allocation') || item.type.startsWith('student')
              ? <Users color={theme.accent} size={20} />
              : item.type.startsWith('application') || item.type.startsWith('teacher')
                ? <ClipboardList color={theme.accent} size={20} />
                : item.type.startsWith('account')
                  ? <CheckCircle color={theme.accent} size={20} />
                  : <Bell color={theme.accent} size={20} />}
        </View>
      );

  return (
    <View style={[s.avatarWrap, { borderColor: theme.border, backgroundColor: theme.softBg }]}>
      {content}
      <View style={[s.statusDot, { backgroundColor: theme.accent }]} />
    </View>
  );
}

function BannerCardBody({
  notification,
  role,
  theme,
  onDismiss,
}: {
  notification: LiveNotificationPayload;
  role?: string;
  theme: CategoryTheme;
  onDismiss: () => void;
}) {
  return (
    <View style={s.content}>
      <BannerAvatar item={notification} role={role} theme={theme} />
      <View style={s.bodyWrap}>
        <View style={s.metaRow}>
          <View style={[s.badge, { backgroundColor: theme.softBg }]}>
            <Text style={[s.badgeText, { color: theme.accent }]}>{theme.label}</Text>
          </View>
          <Text style={s.timeText}>Just now</Text>
          <View style={s.spacer} />
          <Pressable onPress={onDismiss} hitSlop={10} accessibilityLabel="Dismiss notification">
            <Close color="#64748B" width={15} height={15} />
          </Pressable>
        </View>
        <Text style={s.title} numberOfLines={1}>{notification.title}</Text>
        <Text style={s.body} numberOfLines={2}>{notification.body}</Text>
        <View style={s.footerRow}>
          <Text style={s.swipeHint}>Swipe up to dismiss</Text>
          <Text style={[s.ctaText, { color: theme.accent }]}>View ›</Text>
        </View>
      </View>
    </View>
  );
}

export function LiveNotificationBanner({
  notification,
  onDismiss,
}: {
  notification: LiveNotificationPayload | null;
  onDismiss: () => void;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useAuthStore.use.user();
  const queryClient = useQueryClient();
  const translateY = React.useRef(new Animated.Value(-160)).current;
  const progress = React.useRef(new Animated.Value(1)).current;
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissedRef = React.useRef(false);

  const dismiss = React.useCallback(() => {
    if (dismissedRef.current)
      return;
    dismissedRef.current = true;
    if (timerRef.current)
      clearTimeout(timerRef.current);
    Animated.timing(translateY, {
      toValue: -180,
      duration: 200,
      useNativeDriver: true,
    }).start(() => onDismiss());
  }, [onDismiss, translateY]);

  React.useEffect(() => {
    if (!notification)
      return;
    dismissedRef.current = false;
    translateY.setValue(-160);
    progress.setValue(1);
    Animated.spring(translateY, {
      toValue: 0,
      friction: 8,
      tension: 65,
      useNativeDriver: true,
    }).start();
    Animated.timing(progress, {
      toValue: 0,
      duration: AUTO_DISMISS_MS,
      useNativeDriver: false,
    }).start();
    timerRef.current = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => {
      if (timerRef.current)
        clearTimeout(timerRef.current);
    };
  }, [notification, dismiss, progress, translateY]);

  const panResponder = React.useMemo(
    () => PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy < -8 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        if (g.dy < 0)
          translateY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy < -32 || g.vy < -0.5)
          dismiss();
        else
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
    [dismiss, translateY],
  );

  if (!notification)
    return null;

  const theme = getCategoryTheme(notification);
  const progressWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  const handleOpen = () => {
    if (notification.notificationId) {
      client.patch(`/api/notifications/${notification.notificationId}/read`)
        .then(() => queryClient.invalidateQueries({ queryKey: notificationKeys.all }))
        .catch(() => undefined);
    }
    dismiss();
    router.push(resolveNotificationRoute(notification, user) as never);
  };

  return (
    <Animated.View
      style={[s.container, { top: insets.top + 8, transform: [{ translateY }] }]}
      {...panResponder.panHandlers}
    >
      <Pressable onPress={handleOpen} style={s.card} accessibilityRole="button" accessibilityLabel={notification.title}>
        <BannerCardBody notification={notification} role={user?.role} theme={theme} onDismiss={dismiss} />
        <View style={s.progressTrack}>
          <Animated.View style={[s.progressFill, { width: progressWidth, backgroundColor: theme.accent }]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 9999,
    elevation: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 10,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 13,
    gap: 12,
  },
  avatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  bodyWrap: { flex: 1, gap: 3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  badgeText: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  timeText: { fontSize: 10.5, fontWeight: '600', color: '#94A3B8' },
  spacer: { flex: 1 },
  title: { fontSize: 14.5, fontWeight: '800', color: '#0F172A', marginTop: 1 },
  body: { fontSize: 12.5, lineHeight: 17.5, color: '#475569' },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 },
  swipeHint: { fontSize: 10.5, color: '#94A3B8', fontWeight: '500' },
  ctaText: { fontSize: 12, fontWeight: '800' },
  progressTrack: { height: 3, backgroundColor: '#F1F5F9', width: '100%' },
  progressFill: { height: 3, borderRadius: 999 },
});
