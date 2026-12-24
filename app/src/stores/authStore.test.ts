import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from './authStore';

const STORAGE_KEY = 'auth-storage';
const storedSession = { username: 'Ada', userId: 'user-1', token: 'token-1', isAuthenticated: true };

const fetchMock = vi.fn<typeof fetch>();
const storage = new Map<string, string>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  storage.clear();
  useAuthStore.setState(useAuthStore.getInitialState());
});

describe('initializeAuth', () => {
  it.each([
    ['nothing', undefined],
    ['corrupt JSON', '{"token":'],
    ['an unexpected shape', '"token-1"'],
    ['a session without a token', JSON.stringify({ ...storedSession, token: null })],
  ])('starts signed out when storage holds %s', async (_, stored) => {
    if (stored !== undefined) {
      storage.set(STORAGE_KEY, stored);
    }

    await useAuthStore.getState().initializeAuth();

    expect(useAuthStore.getState()).toMatchObject({ isInitialized: true, isAuthenticated: false, token: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes the stored profile', async () => {
    storage.set(STORAGE_KEY, JSON.stringify(storedSession));
    fetchMock.mockResolvedValue(Response.json({ id: 'user-1', nickname: 'Ada L.' }));

    await useAuthStore.getState().initializeAuth();

    expect(useAuthStore.getState()).toMatchObject({ isInitialized: true, isAuthenticated: true, username: 'Ada L.' });
    expect(JSON.parse(storage.get(STORAGE_KEY)!)).toEqual({ ...storedSession, username: 'Ada L.' });
  });

  it.each([401, 403])('clears the stored session on %i', async (status) => {
    storage.set(STORAGE_KEY, JSON.stringify(storedSession));
    fetchMock.mockResolvedValue(new Response(null, { status }));

    await useAuthStore.getState().initializeAuth();

    expect(useAuthStore.getState()).toMatchObject({ isInitialized: true, isAuthenticated: false, token: null });
    expect(storage.has(STORAGE_KEY)).toBe(false);
  });

  it.each([
    ['the network is down', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server fails', () => Promise.resolve(new Response(null, { status: 503 }))],
    ['the rate limit is hit', () => Promise.resolve(new Response('Too many requests.', { status: 429 }))],
  ])('keeps the stored session when %s', async (_, respond) => {
    storage.set(STORAGE_KEY, JSON.stringify(storedSession));
    fetchMock.mockImplementation(respond);

    await useAuthStore.getState().initializeAuth();

    expect(useAuthStore.getState()).toMatchObject({ ...storedSession, isInitialized: true });
    expect(storage.has(STORAGE_KEY)).toBe(true);
  });
});

describe('login', () => {
  it('stores the session', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ accessToken: 'token-1' }))
      .mockResolvedValueOnce(Response.json({ id: 'user-1', nickname: 'Ada' }));

    const result = await useAuthStore.getState().login('ada@example.com', 'secret');

    expect(result.isOk()).toBe(true);
    expect(useAuthStore.getState()).toMatchObject({ ...storedSession, isLoading: false });
    expect(JSON.parse(storage.get(STORAGE_KEY)!)).toEqual(storedSession);
  });

  it('returns the reason for a rejected sign in', async () => {
    fetchMock.mockResolvedValue(Response.json({ title: 'Unauthorized', detail: 'Invalid credentials' }, { status: 401 }));

    const result = await useAuthStore.getState().login('ada@example.com', 'wrong');

    expect(result._unsafeUnwrapErr()).toMatchObject({ status: 401, message: 'Invalid credentials' });
    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: false, isLoading: false });
  });
});

describe('register', () => {
  it('returns the bare string sent for a conflict', async () => {
    fetchMock.mockResolvedValue(Response.json('User already exists', { status: 409 }));

    const result = await useAuthStore.getState().register('ada@example.com', 'Ada', 'secret');

    expect(result._unsafeUnwrapErr()).toMatchObject({ status: 409, message: 'User already exists' });
  });

  it('keeps an existing session when it fails', async () => {
    useAuthStore.setState(storedSession);
    fetchMock.mockResolvedValue(Response.json('User already exists', { status: 409 }));

    await useAuthStore.getState().register('ada@example.com', 'Ada', 'secret');

    expect(useAuthStore.getState()).toMatchObject({ ...storedSession, isLoading: false });
  });
});
