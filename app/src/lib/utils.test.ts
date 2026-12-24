import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatLastActivity } from './utils';

describe('formatLastActivity', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 5, 20, 9, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([
    ['2024-06-20T00:05', 'Today'],
    ['2024-06-20T09:05', 'Today'],
    ['2024-06-19T23:00', 'Yesterday'],
    ['2024-06-18T23:00', '2 days ago'],
    ['2024-06-14T12:00', '6 days ago'],
    ['2024-06-13T12:00', '1 week ago'],
    ['2024-06-07T12:00', '1 week ago'],
    ['2024-06-06T12:00', '2 weeks ago'],
    ['2024-05-22T12:00', '4 weeks ago'],
    ['2024-05-21T12:00', 'May 21, 2024'],
    ['2024-06-23T12:00', 'Jun 23, 2024'],
  ])('describes %s as %s', (dateStr, expected) => {
    expect(formatLastActivity(dateStr)).toBe(expected);
  });
});
