import { useAuthStore } from '~/stores/authStore';
import { ApiError } from './api-error';
import { request } from './http';

export async function apiCall(path: string, options: RequestInit = {}): Promise<Response> {
  const token = useAuthStore.getState().token;
  const headers = {
    ...options.headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    'Content-Type': 'application/json',
  };

  try {
    return await request(path, { ...options, headers });
  } catch (error) {
    const isCurrentSession = useAuthStore.getState().token === token;
    if (error instanceof ApiError && error.status === 401 && isCurrentSession) {
      useAuthStore.getState().logout();
    }
    throw error;
  }
}
