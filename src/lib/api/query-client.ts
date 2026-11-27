/**
 * The app-wide React Query client and its caching rules.
 *
 * How the app stays both FAST and CORRECT:
 *  1. Stale-while-revalidate: cached data is shown instantly; if it is older than `staleTime`
 *     it is refreshed silently in the background. Cold start too (cache is saved on disk).
 *  2. Mutations invalidate the related keys, so changes made in the app show up immediately.
 *  3. Data changed elsewhere is picked up when the app returns to the foreground
 *     (`focusManager`), when a screen regains focus (see `use-query.ts`), and on pull-to-refresh.
 *  4. Cache is per user and wiped on sign-out.
 */
import { focusManager, keepPreviousData, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

import { getStoredUser } from '@/lib/auth/utils';
import {
  clearQueryCache,
  restoreQueryCache,
  startQueryCachePersistence,
} from './query-cache';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Default freshness: repeated visits within this window don't hit the network at all. */
export const DEFAULT_STALE_TIME = 30 * SECOND;
/** How long unused data is kept in memory. Must be >= the persisted max age to be useful. */
const GC_TIME = 24 * 60 * MINUTE;

function shouldRetry(failureCount: number, error: unknown) {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  // 4xx = our request is wrong (or not allowed); retrying can't help.
  if (status && status >= 400 && status < 500)
    return false;
  return failureCount < 2;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: DEFAULT_STALE_TIME,
      gcTime: GC_TIME,
      retry: shouldRetry,
      retryDelay: attempt => Math.min(1000 * 2 ** attempt, 8000),
      refetchOnWindowFocus: true, // = app returns to foreground (see focusManager below)
      refetchOnReconnect: true,
    },
  },
});

/**
 * Per-data freshness, matched by key prefix. Rarely-changing data is cached longer;
 * lists keep showing the previous results while a new filter/search loads (no spinner flash).
 */
function applyQueryDefaults(client: QueryClient) {
  // Changes rarely, and the app itself invalidates it when edited.
  client.setQueryDefaults(['profile'], { staleTime: 5 * MINUTE });
  client.setQueryDefaults(['teacher', 'me'], { staleTime: 2 * MINUTE });
  client.setQueryDefaults(['admin', 'tests', 'testers'], { staleTime: 5 * MINUTE });
  // Expensive aggregate reports.
  client.setQueryDefaults(['admin', 'analytics'], { staleTime: 2 * MINUTE });

  // List screens with filters / search / month pickers.
  const lists = [
    ['admin', 'student-enquiries'],
    ['admin', 'teacher-enquiries'],
    ['admin', 'teachers'],
    ['admin', 'students'],
    ['admin', 'allocations'],
    ['admin', 'users'],
    ['admin', 'payments', 'list'],
    ['admin', 'payments', 'payouts'],
    ['admin', 'mail', 'logs'],
  ];
  lists.forEach(key => client.setQueryDefaults(key, { placeholderData: keepPreviousData }));
}

/* ------------------------------ Persistence ------------------------------ */

let storage: ReturnType<typeof createMMKV> | null = null;
// Separate store from auth/settings so clearing the cache can never touch them.
const getStorage = () => (storage ??= createMMKV({ id: 'wf-query-cache' }));

let started = false;

/** Call once at startup, before the first screen renders. */
export function initQueryCache() {
  if (started)
    return;
  started = true;

  applyQueryDefaults(queryClient);

  try {
    // Show last-known data immediately (only if it belongs to the signed-in user).
    restoreQueryCache(queryClient, getStorage(), getStoredUser()?.id);
    const persistence = startQueryCachePersistence(
      queryClient,
      getStorage(),
      () => getStoredUser()?.id,
    );

    AppState.addEventListener('change', (state) => {
      // Back to foreground: stale queries refetch. Going away: save right now.
      focusManager.setFocused(state === 'active');
      if (state !== 'active')
        persistence.flush();
    });
  }
  catch (error) {
    // The cache is an optimisation; if storage is unavailable the app still works.
    console.warn('[query-cache] persistence disabled:', error);
  }
}

/** Forget all cached server data (memory + disk). Called on sign-out. */
export function clearAllCachedData() {
  try {
    clearQueryCache(queryClient, getStorage());
  }
  catch {
    queryClient.clear();
  }
}
