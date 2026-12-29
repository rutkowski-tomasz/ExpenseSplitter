import { QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '~/stores/authStore';
import { ApiError } from './api-error';

const MAX_RETRIES = 1;

export function shouldRetry(failureCount: number, error: Error): boolean {
  const isClientError = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !isClientError && failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry },
    },
  });
}

export function clearCacheOnSessionChange(queryClient: QueryClient): () => void {
  return useAuthStore.subscribe((state, previousState) => {
    if (previousState.token && previousState.token !== state.token) {
      queryClient.clear();
    }
  });
}
