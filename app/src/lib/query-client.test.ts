import { afterEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '~/stores/authStore';
import { ApiError } from './api-error';
import { clearCacheOnSessionChange, createQueryClient, shouldRetry } from './query-client';

describe('shouldRetry', () => {
  it.each([400, 401, 403, 404, 409, 429])('never retries %i', (status) => {
    expect(shouldRetry(0, new ApiError(status, 'Rejected'))).toBe(false);
  });

  it.each([0, 500, 502])('retries %i once', (status) => {
    expect(shouldRetry(0, new ApiError(status, 'Unavailable'))).toBe(true);
    expect(shouldRetry(1, new ApiError(status, 'Unavailable'))).toBe(false);
  });

  it('is the default for queries', () => {
    expect(createQueryClient().getDefaultOptions().queries?.retry).toBe(shouldRetry);
  });
});

describe('clearCacheOnSessionChange', () => {
  afterEach(() => useAuthStore.setState(useAuthStore.getInitialState()));

  it('drops cached data when the user signs out', () => {
    const queryClient = createQueryClient();
    useAuthStore.setState({ token: 'token-1' });
    const unsubscribe = clearCacheOnSessionChange(queryClient);
    queryClient.setQueryData(['settlements'], ['private']);

    useAuthStore.setState({ isLoading: true });
    expect(queryClient.getQueryData(['settlements'])).toEqual(['private']);

    useAuthStore.setState({ token: null });
    expect(queryClient.getQueryData(['settlements'])).toBeUndefined();

    unsubscribe();
  });
});
