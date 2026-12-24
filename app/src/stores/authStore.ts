import { create } from 'zustand';
import { ok, err, Result } from 'neverthrow';
import { z } from 'zod';
import { ApiError, toApiError } from '~/lib/api-error';
import { request } from '~/lib/http';

const AUTH_STORAGE_KEY = 'auth-storage';

export interface LoginResponse {
  accessToken: string;
}

interface CurrentUserResponse {
  id: string;
  nickname: string;
}

type AuthState = {
  username: string | null;
  userId: string | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  login: (email: string, password: string) => Promise<Result<boolean, ApiError>>;
  register: (email: string, nickname: string, password: string) => Promise<Result<boolean, ApiError>>;
  logout: () => void;
  initializeAuth: () => Promise<void>;
}

const storedAuthSchema = z.object({
  username: z.string().nullable(),
  userId: z.string().nullable(),
  token: z.string().min(1),
  isAuthenticated: z.literal(true),
});

type StoredAuth = z.infer<typeof storedAuthSchema>;

const SIGNED_OUT = { username: null, userId: null, token: null, isAuthenticated: false };

const getStoredAuth = (): StoredAuth | null => {
  try {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    return stored ? storedAuthSchema.parse(JSON.parse(stored)) : null;
  } catch {
    return null;
  }
};

const setStoredAuth = (auth: StoredAuth) => {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
};

const clearStoredAuth = () => {
  localStorage.removeItem(AUTH_STORAGE_KEY);
};

const authCall = async (path: string, body: object) => {
  return await request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
};

const getSession = async (token: string): Promise<StoredAuth> => {
  const response = await request('/api/v1/Users/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const user: CurrentUserResponse = await response.json();
  return { username: user.nickname, userId: user.id, token, isAuthenticated: true };
};

const isSessionRejected = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 401 || error.status === 403);

export const useAuthStore = create<AuthState>((set) => ({
  ...SIGNED_OUT,
  isLoading: false,
  isInitialized: false,

  initializeAuth: async () => {
    const storedAuth = getStoredAuth();
    if (!storedAuth) {
      set({ isInitialized: true });
      return;
    }

    try {
      const session = await getSession(storedAuth.token);
      set({ ...session, isInitialized: true });
      setStoredAuth(session);
    } catch (error) {
      if (isSessionRejected(error)) {
        set({ isInitialized: true });
        clearStoredAuth();
      } else {
        set({ ...storedAuth, isInitialized: true });
      }
    }
  },

  login: async (email, password): Promise<Result<boolean, ApiError>> => {
    set({ isLoading: true });
    try {
      const response = await authCall('/api/v1/Users/login', { email, password });
      const { accessToken }: LoginResponse = await response.json();
      const session = await getSession(accessToken);
      set({ ...session, isLoading: false });
      setStoredAuth(session);
      return ok(true);
    } catch (error) {
      set({ ...SIGNED_OUT, isLoading: false });
      clearStoredAuth();
      return err(toApiError(error));
    }
  },

  register: async (email, nickname, password): Promise<Result<boolean, ApiError>> => {
    set({ isLoading: true });
    try {
      await authCall('/api/v1/Users/register', { email, nickname, password });
      set({ isLoading: false });
      return ok(true);
    } catch (error) {
      set({ isLoading: false });
      return err(toApiError(error));
    }
  },

  logout: () => {
    set(SIGNED_OUT);
    clearStoredAuth();
  },
}));
