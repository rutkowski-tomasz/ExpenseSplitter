import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatCurrency, formatDate, pluralize, todayIsoDate } from './format';

describe('formatCurrency', () => {
  it.each([
    [1234.5, '$1,234.50'],
    [-5, '-$5.00'],
    [0, '$0.00'],
    [-0.001, '$0.00'],
  ])('formats %d as %s', (value, expected) => {
    expect(formatCurrency(value)).toBe(expected);
  });

  it.each([
    [5, '+$5.00'],
    [-5, '-$5.00'],
    [0, '$0.00'],
    [0.001, '$0.00'],
  ])('formats signed %d as %s', (value, expected) => {
    expect(formatCurrency(value, { signed: true })).toBe(expected);
  });
});

describe('pluralize', () => {
  it.each([
    [0, 'participants', 'people'],
    [1, 'participant', 'person'],
    [2, 'participants', 'people'],
  ])('picks the form for %d', (count, regular, irregular) => {
    expect(pluralize(count, 'participant')).toBe(regular);
    expect(pluralize(count, 'person', 'people')).toBe(irregular);
  });
});

describe.each(['America/Los_Angeles', 'UTC', 'Pacific/Auckland'])('dates in %s', (timeZone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', timeZone);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('shows the stored calendar day', () => {
    expect(formatDate('2024-01-05')).toBe('Jan 5, 2024');
  });

  it('uses the local calendar day for today', () => {
    vi.setSystemTime(new Date(2024, 0, 5, 0, 30));
    expect(todayIsoDate()).toBe('2024-01-05');

    vi.setSystemTime(new Date(2024, 0, 5, 23, 30));
    expect(todayIsoDate()).toBe('2024-01-05');
  });
});
