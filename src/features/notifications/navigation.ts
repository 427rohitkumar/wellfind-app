import type { AuthUser } from '@/lib/auth/utils';
import { isAdminRole } from '@/lib/auth/utils';

/** What a notification carries about where it leads. It is only a hint: access is checked again here and by the API. */
export type NotificationTarget = {
  screen?: string | null;
  type?: string | null;
  entityType?: string | null;
  entityId?: string | number | null;
  notificationId?: string | number | null;
};

export const NOTIFICATION_CENTER_ROUTE = '/notifications';

/** Screens a notification may open. Anything else (or anything the user may not see) falls back to the Notification Center. */
const TEACHER_ROUTES: RegExp[] = [
  /^\/application$/,
  /^\/fees$/,
  /^\/history$/,
  /^\/students$/,
  /^\/profile$/,
  /^\/teacher-student\/\d+$/,
  /^\/entry-tests$/,
  /^\/entry-test\/\d+$/,
];

const ADMIN_ROUTES: { pattern: RegExp; module: string | null }[] = [
  { pattern: /^\/admin\/enquiry\/\d+$/, module: 'student_inquiries' },
  { pattern: /^\/admin\/application\/\d+$/, module: 'teacher_inquiries' },
  { pattern: /^\/admin\/teacher-payments$/, module: 'payments' },
  { pattern: /^\/admin\/allocations$/, module: 'allocation' },
  { pattern: /^\/admin\/profile$/, module: null },
];

function canSee(user: Pick<AuthUser, 'role' | 'permissions'>, module: string) {
  if (user.role === 'super_admin' || user.role === 'admin')
    return true;
  return !!user.permissions?.[module];
}

/**
 * Turns a notification into an app route, or the Notification Center when the target is unknown,
 * malformed or not allowed for this user (role / module permission). The detail screens then load
 * the record through the API, which enforces access again and shows its own error if the record
 * is missing or not accessible.
 */
export function resolveNotificationRoute(
  target: NotificationTarget | null | undefined,
  user: Pick<AuthUser, 'role' | 'permissions'> | null | undefined,
): string {
  if (!user)
    return NOTIFICATION_CENTER_ROUTE;
  let screen = typeof target?.screen === 'string' ? target.screen.trim() : '';
  if (!screen.startsWith('/'))
    return NOTIFICATION_CENTER_ROUTE;
  if (isAdminRole(user.role)) {
    if (screen === '/profile')
      screen = '/admin/profile';
    const match = ADMIN_ROUTES.find(r => r.pattern.test(screen));
    if (match && (match.module === null || canSee(user, match.module)))
      return screen;
    return NOTIFICATION_CENTER_ROUTE;
  }
  return TEACHER_ROUTES.some(r => r.test(screen)) ? screen : NOTIFICATION_CENTER_ROUTE;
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
