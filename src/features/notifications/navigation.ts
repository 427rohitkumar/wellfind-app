import type { AuthUser } from '@/lib/auth/utils';

/** What a notification carries about where it leads. It is only a hint: access is checked again here and by the API. */
export type NotificationTarget = {
  screen?: string | null;
  type?: string | null;
  entityType?: string | number | null;
  entityId?: string | number | null;
  notificationId?: string | number | null;
};

export const NOTIFICATION_CENTER_ROUTE = '/notifications';

/** Screens a notification may open inside the mobile app (Admin UI is Web CRM only). */
const APP_ROUTES: RegExp[] = [
  /^\/application$/,
  /^\/fees$/,
  /^\/history$/,
  /^\/students$/,
  /^\/profile$/,
  /^\/parent$/,
  /^\/parent\/profile$/,
  /^\/parent\/requests$/,
  /^\/parent\/tutor$/,
  /^\/requests$/,
  /^\/request\/\d+$/,
  /^\/tracking\/\d+$/,
  /^\/teacher-student\/\d+$/,
  /^\/entry-tests$/,
  /^\/entry-test\/\d+$/,
];

/**
 * Turns a notification into an app route, or the Notification Center when the target is unknown,
 * malformed, or points to a Web CRM `/admin/*` screen (which no longer exists in the mobile app).
 */
export function resolveNotificationRoute(
  target: NotificationTarget | null | undefined,
  user: Pick<AuthUser, 'role' | 'permissions'> | null | undefined,
): string {
  if (!user)
    return NOTIFICATION_CENTER_ROUTE;
  const screen = typeof target?.screen === 'string' ? target.screen.trim() : '';
  if (!screen.startsWith('/') || screen.startsWith('/admin'))
    return NOTIFICATION_CENTER_ROUTE;
  const legacyMatch = screen.match(/^\/teacher-request\/(\d+)$/);
  if (legacyMatch)
    return `/request/${legacyMatch[1]}`;
  if (APP_ROUTES.some(r => r.test(screen)))
    return screen;
  // Fallback: demo request notifications without a matching screen still open the request detail page.
  if (target?.entityType === 'demo-requests' && target.entityId != null && /^\d+$/.test(String(target.entityId)))
    return `/request/${target.entityId}`;
  return NOTIFICATION_CENTER_ROUTE;
}

/** Reads the `data` map of a received/tapped push (FCM sends string values only). */
export function parseNotificationData(data: unknown): NotificationTarget {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);
  return {
    screen: str(d.screen),
    type: str(d.type),
    entityType: str(d.entityType),
    entityId: str(d.entityId),
    notificationId: str(d.notificationId),
  };
}
