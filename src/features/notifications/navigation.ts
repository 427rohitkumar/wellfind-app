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
  /^\/parent\/requirement$/,
  /^\/parent\/study-mode$/,
  /^\/parent\/tutor$/,
  /^\/parent\/tracking\/\d+$/,
  /^\/parent\/tracking\/syllabus\/\d+$/,
  /^\/parent\/tracking\/tests\/\d+$/,
  /^\/parent\/tracking\/report\/\d+$/,
  /^\/parent-teacher\/\d+$/,
  /^\/requests$/,
  /^\/request\/\d+$/,
  /^\/tracking\/\d+$/,
  /^\/tracking\/syllabus\/\d+$/,
  /^\/tracking\/tests\/\d+$/,
  /^\/tracking\/report\/\d+$/,
  /^\/teacher-student\/\d+$/,
  /^\/entry-tests$/,
  /^\/entry-test\/\d+$/,
];

const NUMERIC_ID = /^\d+$/;

function isSafeQuery(query: string): boolean {
  if (!query)
    return true;
  return /^[\w=&-]+$/.test(query);
}

function inferFallbackRoute(
  target: NotificationTarget | null | undefined,
  role?: string | null,
): string {
  const type = typeof target?.type === 'string' ? target.type.toLowerCase() : '';
  const entityType = typeof target?.entityType === 'string' ? target.entityType.toLowerCase() : '';
  const rawId = target?.entityId != null ? String(target.entityId).trim() : '';
  const id = NUMERIC_ID.test(rawId) ? rawId : null;
  const isParent = role === 'student';

  if (type.includes('syllabus') && id)
    return isParent ? `/parent/tracking/syllabus/${id}` : `/tracking/syllabus/${id}`;
  if ((type.includes('test') || type.includes('quiz')) && id)
    return isParent ? `/parent/tracking/tests/${id}` : `/tracking/tests/${id}`;
  if (type.includes('report') && id)
    return isParent ? `/parent/tracking/report/${id}` : `/tracking/report/${id}`;
  if ((type.includes('smart') || type.includes('attendance') || type.includes('session') || type.includes('homework')) && id)
    return isParent ? `/parent/tracking/${id}` : `/tracking/${id}`;
  if (type.includes('kyc'))
    return '/profile?tab=kyc';
  if (entityType === 'demo-requests' && id)
    return isParent ? `/parent/tracking/${id}` : `/request/${id}`;
  if (type.includes('payment') || type.includes('payout') || type.includes('fee'))
    return isParent ? '/parent/tutor' : '/fees';
  if (type.includes('demo') || type.includes('booking') || type.includes('request'))
    return isParent ? '/parent/requests' : '/requests';
  if (type.includes('allocation') || type.includes('student'))
    return isParent ? '/parent/tutor' : '/students';
  if (type.includes('application'))
    return isParent ? '/parent' : '/application';
  return NOTIFICATION_CENTER_ROUTE;
}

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
  const rawScreen = typeof target?.screen === 'string' ? target.screen.trim() : '';
  if (rawScreen) {
    if (!rawScreen.startsWith('/') || rawScreen.startsWith('/admin'))
      return NOTIFICATION_CENTER_ROUTE;
    const qIdx = rawScreen.indexOf('?');
    const pathname = qIdx >= 0 ? rawScreen.slice(0, qIdx) : rawScreen;
    const query = qIdx >= 0 ? rawScreen.slice(qIdx + 1) : '';
    if (!isSafeQuery(query))
      return NOTIFICATION_CENTER_ROUTE;
    const legacyMatch = pathname.match(/^\/teacher-request\/(\d+)$/);
    if (legacyMatch)
      return `/request/${legacyMatch[1]}${query ? `?${query}` : ''}`;
    if (APP_ROUTES.some(r => r.test(pathname)))
      return `${pathname}${query ? `?${query}` : ''}`;
  }
  return inferFallbackRoute(target, user.role);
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
