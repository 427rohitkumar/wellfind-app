/**
 * Client-side query cache persistence (pure logic, storage is injected so it can be unit tested).
 *
 * Goal: the app opens with the last-known data already on screen (stale-while-revalidate)
 * instead of spinners, while React Query silently refetches anything older than its
 * `staleTime`. Nothing here decides *freshness*: that is `staleTime` + invalidation.
 *
 * Safety rules:
 *  - The cache belongs to ONE user: it is only restored when the stored user id matches.
 *  - It is wiped on sign-out (see `clearAllCachedData` in query-client.ts).
 *  - Only successful, reasonably recent queries are saved; search results are never saved.
 *  - A version number lets us drop old caches whenever the data shape changes.
 */
import type { DehydratedState, Query, QueryClient } from '@tanstack/react-query';
import { dehydrate, hydrate } from '@tanstack/react-query';

/** The subset of the MMKV API used here (an in-memory fake works in tests). */
export type CacheStorage = {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => unknown;
};

/** Bump when the shape of cached data changes, so old caches are discarded. */
export const CACHE_VERSION = 1;
export const CACHE_KEY = 'wf-query-cache';
/** Data older than this is never restored or saved. */
export const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/** Safety valve: skip saving (and drop the old copy) if the cache grows past this. */
export const CACHE_MAX_BYTES = 3_000_000;
const SAVE_DEBOUNCE_MS = 1500;

type PersistedCache = {
  version: number;
  userId: number;
  savedAt: number;
  state: DehydratedState;
};

function hasSearchTerm(queryKey: readonly unknown[]) {
  return queryKey.some(
    part =>
      part !== null
      && typeof part === 'object'
      && 'search' in part
      && Boolean((part as { search?: unknown }).search),
  );
}

/** Which queries are written to disk. Opt out per query with `meta: { persist: false }`. */
export function shouldPersistQuery(query: Query, now = Date.now()): boolean {
  if (query.state.status !== 'success')
    return false;
  if (query.meta?.persist === false)
    return false;
  if (now - query.state.dataUpdatedAt > CACHE_MAX_AGE_MS)
    return false;
  // Typed-in search results are throw-away; don't fill the disk with them.
  return !hasSearchTerm(query.queryKey);
}

/** Saves the current cache for `userId`. No-ops when nobody is signed in. */
export function persistQueryCache(
  client: QueryClient,
  storage: CacheStorage,
  userId: number | null | undefined,
) {
  if (!userId)
    return;
  const state = dehydrate(client, {
    shouldDehydrateQuery: query => shouldPersistQuery(query),
    shouldDehydrateMutation: () => false,
  });
  const payload = JSON.stringify({
    version: CACHE_VERSION,
    userId,
    savedAt: Date.now(),
    state,
  } satisfies PersistedCache);
  if (payload.length > CACHE_MAX_BYTES) {
    storage.remove(CACHE_KEY);
    return;
  }
  storage.set(CACHE_KEY, payload);
}

/**
 * Loads the saved cache into `client`. Returns true if something was restored.
 * Restored queries keep their original timestamp, so anything older than its
 * `staleTime` is refetched in the background as soon as a screen uses it.
 */
export function restoreQueryCache(
  client: QueryClient,
  storage: CacheStorage,
  userId: number | null | undefined,
): boolean {
  const raw = storage.getString(CACHE_KEY);
  if (!raw)
    return false;
  try {
    const saved = JSON.parse(raw) as PersistedCache;
    const usable
      = saved.version === CACHE_VERSION
        && !!userId
        && saved.userId === userId
        && Date.now() - saved.savedAt <= CACHE_MAX_AGE_MS;
    if (!usable) {
      storage.remove(CACHE_KEY);
      return false;
    }
    hydrate(client, saved.state);
    return true;
  }
  catch {
    storage.remove(CACHE_KEY);
    return false;
  }
}

/** Forgets everything: memory and disk. Used on sign-out. */
export function clearQueryCache(client: QueryClient, storage: CacheStorage) {
  client.clear();
  storage.remove(CACHE_KEY);
}

/**
 * Saves the cache shortly after it changes. Returns `flush` (save right now, e.g. when the
 * app goes to the background) and `stop`.
 */
export function startQueryCachePersistence(
  client: QueryClient,
  storage: CacheStorage,
  getUserId: () => number | null | undefined,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    try {
      persistQueryCache(client, storage, getUserId());
    }
    catch {
      // Persistence is best effort; a storage hiccup must never break the app.
    }
  };

  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' && event.type !== 'removed')
      return;
    if (timer)
      clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DEBOUNCE_MS);
  });

  return {
    flush,
    stop: () => {
      unsubscribe();
      if (timer)
        clearTimeout(timer);
    },
  };
}
