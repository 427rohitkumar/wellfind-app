import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import * as React from 'react';

import { useQuery } from './use-query';

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('useQuery wrapper', () => {
  it('returns data like React Query', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(
      () => useQuery({ queryKey: ['ok'], queryFn: async () => ({ n: 1 }) }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.data).toEqual({ n: 1 }));
    expect(result.current.error).toBeNull();
  });

  it('shows the error when there is nothing cached to show', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(
      () => useQuery({ queryKey: ['fail'], queryFn: async () => Promise.reject(new Error('offline')) }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.data).toBeUndefined();
  });

  it('keeps showing cached data (no error) when a refresh fails', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(['cached'], { n: 1 });

    const { result } = renderHook(
      () => useQuery({ queryKey: ['cached'], queryFn: async () => Promise.reject(new Error('offline')) }),
      { wrapper },
    );
    // The background refetch fails, but the screen must keep its data and see no error.
    await waitFor(() => expect(client.getQueryState(['cached'])?.status).toBe('error'));
    expect(result.current.data).toEqual({ n: 1 });
    expect(result.current.error).toBeNull();
    expect(result.current.isError).toBe(false);
    expect(result.current.status).toBe('success');
  });
});
