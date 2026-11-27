/**
 * Drop-in replacement for React Query's `useQuery`, used by all data hooks.
 * It adds two behaviours that matter for a fast-feeling app:
 *
 *  1. Cached data survives a failed refresh. If we already have data and a background refetch
 *     fails (offline, server blip) the screen keeps showing the data instead of swapping it for
 *     an error page. Errors only surface when there is nothing to show.
 *  2. Screens refresh when you come back to them. Tabs and stacked screens stay mounted, so
 *     React Query's "refetch on mount" doesn't run when you return. On focus we refetch, but
 *     only if the data is older than its `staleTime` (so no extra requests while it is fresh).
 */
import type { QueryKey, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import { NavigationContext } from '@react-navigation/native';
import { hashKey, useQueryClient, useQuery as useReactQuery } from '@tanstack/react-query';
import * as React from 'react';

function useRefetchStaleOnFocus(queryKey: QueryKey, enabled: boolean | undefined) {
  const navigation = React.use(NavigationContext); // undefined outside a navigator
  const queryClient = useQueryClient();
  const keyHash = hashKey(queryKey);
  const keyRef = React.useRef(queryKey);
  React.useEffect(() => {
    keyRef.current = queryKey;
  });

  React.useEffect(() => {
    if (!navigation || enabled === false)
      return;

    let hasLeft = false;
    const offBlur = navigation.addListener('blur', () => {
      hasLeft = true;
    });
    const offFocus = navigation.addListener('focus', () => {
      // The first focus is the initial mount, which React Query already handles.
      if (!hasLeft)
        return;
      hasLeft = false;
      queryClient.refetchQueries({ queryKey: keyRef.current, exact: true, stale: true, type: 'active' });
    });
    return () => {
      offBlur();
      offFocus();
    };
  }, [navigation, queryClient, keyHash, enabled]);
}

export function useQuery<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(options: UseQueryOptions<TQueryFnData, TError, TData, TQueryKey>): UseQueryResult<TData, TError> {
  const result = useReactQuery(options);
  useRefetchStaleOnFocus(options.queryKey, options.enabled as boolean | undefined);

  // Hide the error while cached data is still on screen.
  return new Proxy(result, {
    get(target, prop) {
      if (target.data !== undefined) {
        if (prop === 'error')
          return null;
        if (prop === 'isError')
          return false;
        if (prop === 'status')
          return 'success';
      }
      return Reflect.get(target, prop);
    },
  });
}
