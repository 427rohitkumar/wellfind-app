import type { AuthUser } from '@/lib/auth/utils';

import { getItem, removeItem, setItem } from '@/lib/storage';

export type AppMode = 'teacher' | 'student';

const ACTIVE_APP_MODE_KEY = 'active-app-mode';

export function getActiveAppMode(): AppMode | null {
  const mode = getItem<string>(ACTIVE_APP_MODE_KEY);
  return mode === 'teacher' || mode === 'student' ? mode : null;
}

export function setActiveAppMode(mode: AppMode) {
  setItem<AppMode>(ACTIVE_APP_MODE_KEY, mode);
}

export function clearActiveAppMode() {
  removeItem(ACTIVE_APP_MODE_KEY);
}

/** Returns all mobile app roles (`teacher` | `student`) linked to this user identity. */
export function getUserAppRoles(user?: AuthUser | null): AppMode[] {
  if (!user)
    return [];
  const raw = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
  const out = new Set<AppMode>();
  for (const r of raw) {
    if (r === 'teacher' || r === 'student')
      out.add(r);
  }
  return Array.from(out);
}

/** Resolves the landing route for the user based on their last active app mode. */
export function resolveAppHomeRoute(user?: AuthUser | null): '/' | '/parent' {
  const roles = getUserAppRoles(user);
  const last = getActiveAppMode();
  if (last && roles.includes(last))
    return last === 'student' ? '/parent' : '/';
  if (roles.includes('teacher'))
    return '/';
  if (roles.includes('student'))
    return '/parent';
  return '/';
}
