import { describe, expect, it } from 'vitest';
import { getSafeReturnTo, readReturnTo, withReturnTo } from './return-to';

describe('getSafeReturnTo', () => {
  it.each([
    '/settlements/join?inviteCode=abc123',
    '/settlements/42/expenses/7/edit',
    '/settlements/42?tab=balances#top',
  ])('keeps the same-app path %s', (path) => {
    expect(getSafeReturnTo(path)).toBe(path);
  });

  it.each([
    null,
    '',
    'settlements/42',
    'https://evil.example',
    'https:evil.example',
    '//evil.example',
    '///evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    '/.//evil.example',
    '/settlements/..//evil.example',
    ' //evil.example',
    'javascript:alert(1)',
    'data:text/html,hi',
    '//',
  ])('replaces %j with the dashboard', (value) => {
    expect(getSafeReturnTo(value)).toBe('/dashboard');
  });
});

describe('withReturnTo', () => {
  it('survives a round trip through the login URL', () => {
    const target = '/settlements/join?inviteCode=abc&from=mail#join';
    const loginUrl = withReturnTo('/login', target);

    expect(loginUrl).toMatch(/^\/login\?returnTo=/);
    expect(readReturnTo(new URL(loginUrl, 'http://localhost').searchParams)).toBe(target);
  });

  it('leaves the URL clean when returning to the dashboard', () => {
    expect(withReturnTo('/login', '/dashboard')).toBe('/login');
  });
});
