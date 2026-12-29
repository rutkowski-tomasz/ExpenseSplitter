import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  ['', 'https://localhost:5001'],
  ['https://api.example.com', 'https://api.example.com'],
  ['https://api.example.com/', 'https://api.example.com'],
])('resolves VITE_API_BASE_URL "%s" to %s', async (value, expected) => {
  vi.stubEnv('VITE_API_BASE_URL', value);

  const { API_BASE_URL } = await import('~/config');

  expect(API_BASE_URL).toBe(expected);
});
