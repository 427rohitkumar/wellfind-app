import type { CacheStorage } from './query-cache';
import { QueryClient } from '@tanstack/react-query';

import {
  CACHE_KEY,
  CACHE_MAX_AGE_MS,
  CACHE_VERSION,
  clearQueryCache,
  persistQueryCache,
  restoreQueryCache,
  startQueryCachePersistence,
} from './query-cache';

function fakeStorage(): CacheStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getString: key => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: key => data.delete(key),
  };
}

const newClient = () => new QueryClient();

describe('query cache persistence', () => {
  it('restores saved data for the same user, with its original timestamp', () => {
    const storage = fakeStorage();
    const source = newClient();
    source.setQueryData(['teacher', 'me'], { name: 'Asha' });
    persistQueryCache(source, storage, 7);

    const target = newClient();
    expect(restoreQueryCache(target, storage, 7)).toBe(true);
    expect(target.getQueryData(['teacher', 'me'])).toEqual({ name: 'Asha' });
    expect(target.getQueryState(['teacher', 'me'])?.dataUpdatedAt).toBe(
      source.getQueryState(['teacher', 'me'])?.dataUpdatedAt,
    );
  });

  it('never restores another user\'s data, and deletes it', () => {
    const storage = fakeStorage();
    const source = newClient();
    source.setQueryData(['admin', 'students', {}], { docs: [1, 2, 3] });
    persistQueryCache(source, storage, 1);

    const target = newClient();
    expect(restoreQueryCache(target, storage, 2)).toBe(false);
    expect(target.getQueryData(['admin', 'students', {}])).toBeUndefined();
    expect(storage.data.has(CACHE_KEY)).toBe(false);
  });

  it('does not save or restore when nobody is signed in', () => {
    const storage = fakeStorage();
    const source = newClient();
    source.setQueryData(['profile'], { name: 'x' });
    persistQueryCache(source, storage, null);
    expect(storage.data.has(CACHE_KEY)).toBe(false);

    persistQueryCache(source, storage, 3);
    expect(restoreQueryCache(newClient(), storage, null)).toBe(false);
  });

  it('skips search results, failed queries and opted-out queries', async () => {
    const storage = fakeStorage();
    const source = newClient();
    source.setQueryData(['admin', 'students', { status: 'active' }], 'keep');
    source.setQueryData(['admin', 'students', { search: 'ravi' }], 'search-result');
    source.setQueryDefaults(['admin', 'secret'], { meta: { persist: false } });
    source.setQueryData(['admin', 'secret'], 'opted-out');
    await source
      .fetchQuery({ queryKey: ['admin', 'broken'], queryFn: () => Promise.reject(new Error('boom')), retry: false })
      .catch(() => undefined);

    persistQueryCache(source, storage, 5);
    const target = newClient();
    restoreQueryCache(target, storage, 5);

    expect(target.getQueryData(['admin', 'students', { status: 'active' }])).toBe('keep');
    expect(target.getQueryData(['admin', 'students', { search: 'ravi' }])).toBeUndefined();
    expect(target.getQueryData(['admin', 'secret'])).toBeUndefined();
    expect(target.getQueryData(['admin', 'broken'])).toBeUndefined();
  });

  it('drops caches that are too old or from another version', () => {
    const storage = fakeStorage();
    const source = newClient();
    source.setQueryData(['profile'], { name: 'x' });
    persistQueryCache(source, storage, 4);

    const saved = JSON.parse(storage.data.get(CACHE_KEY)!);
    storage.data.set(CACHE_KEY, JSON.stringify({ ...saved, savedAt: Date.now() - CACHE_MAX_AGE_MS - 1000 }));
    expect(restoreQueryCache(newClient(), storage, 4)).toBe(false);

    storage.data.set(CACHE_KEY, JSON.stringify({ ...saved, version: CACHE_VERSION + 1 }));
    expect(restoreQueryCache(newClient(), storage, 4)).toBe(false);
    expect(storage.data.has(CACHE_KEY)).toBe(false);
  });

  it('survives a corrupted cache', () => {
    const storage = fakeStorage();
    storage.data.set(CACHE_KEY, '{not json');
    expect(restoreQueryCache(newClient(), storage, 1)).toBe(false);
    expect(storage.data.has(CACHE_KEY)).toBe(false);
  });
});

describe('query cache lifecycle', () => {
  it('clears memory and disk together (sign-out)', () => {
    const storage = fakeStorage();
    const client = newClient();
    client.setQueryData(['profile'], { name: 'x' });
    persistQueryCache(client, storage, 9);

    clearQueryCache(client, storage);
    expect(client.getQueryData(['profile'])).toBeUndefined();
    expect(storage.data.has(CACHE_KEY)).toBe(false);
  });

  it('saves shortly after the cache changes, and flush() saves immediately', () => {
    jest.useFakeTimers();
    try {
      const storage = fakeStorage();
      const client = newClient();
      const persistence = startQueryCachePersistence(client, storage, () => 11);

      client.setQueryData(['teacher', 'me'], { name: 'Asha' });
      expect(storage.data.has(CACHE_KEY)).toBe(false); // debounced
      jest.advanceTimersByTime(2000);
      expect(storage.data.has(CACHE_KEY)).toBe(true);

      client.setQueryData(['teacher', 'me'], { name: 'Asha K' });
      persistence.flush();
      expect(JSON.parse(storage.data.get(CACHE_KEY)!).state.queries[0].state.data).toEqual({ name: 'Asha K' });
      persistence.stop();
    }
    finally {
      jest.useRealTimers();
    }
  });
});
