import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '~/stores/authStore';
import { apiCall } from './api';
import { ApiError } from './api-error';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() });
  useAuthStore.setState({ token: 'token-1', isAuthenticated: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('apiCall', () => {
  it('returns successful responses and sends the token', async () => {
    fetchMock.mockResolvedValue(Response.json({ id: 1 }));

    const response = await apiCall('/api/v1/Settlements');

    expect(await response.json()).toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledWith('https://localhost:5001/api/v1/Settlements', {
      headers: { Authorization: 'Bearer token-1', 'Content-Type': 'application/json' },
      cache: 'no-store',
    });
  });

  it.each([400, 403, 404, 409, 429, 500])('throws an ApiError for %i and keeps the session', async (status) => {
    fetchMock.mockResolvedValue(new Response('"Rejected"', { status }));

    const error = await apiCall('/api/v1/Expenses/1', { method: 'DELETE' }).catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, message: 'Rejected' });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('throws a readable ApiError when the server cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiCall('/api/v1/Settlements')).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      message: 'Could not reach the server. Please check your connection and try again.',
    });
  });

  it('signs out on 401', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(apiCall('/api/v1/Settlements')).rejects.toMatchObject({ status: 401 });

    expect(useAuthStore.getState()).toMatchObject({ token: null, isAuthenticated: false });
    expect(localStorage.removeItem).toHaveBeenCalledWith('auth-storage');
  });

  it('keeps a newer session when an older request returns 401', async () => {
    fetchMock.mockImplementation(async () => {
      useAuthStore.setState({ token: 'token-2' });
      return new Response(null, { status: 401 });
    });

    await expect(apiCall('/api/v1/Settlements')).rejects.toMatchObject({ status: 401 });

    expect(useAuthStore.getState()).toMatchObject({ token: 'token-2', isAuthenticated: true });
  });
});
