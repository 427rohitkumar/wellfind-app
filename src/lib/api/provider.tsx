/* eslint-disable react-refresh/only-export-components */
import { QueryClientProvider } from '@tanstack/react-query';
import * as React from 'react';

import { initQueryCache, queryClient } from './query-client';

export { queryClient };

// Dev-only inspector: not loaded at all in release builds.
const useReactQueryDevTools: (client: typeof queryClient) => void = __DEV__
  ? require('@dev-plugins/react-query').useReactQueryDevTools
  : () => {};

// Runs once, before the first screen renders: restores the saved cache and starts saving it.
initQueryCache();

export function APIProvider({ children }: { children: React.ReactNode }) {
  useReactQueryDevTools(queryClient);
  return (
    // Provide the client to your App
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
