import { describe, expect, it } from 'vitest';
import { getPrefilledExpensePath, parseExpensePrefill } from './expense-prefill';

const toSearch = (value: unknown) => `?${new URLSearchParams({ prefill: JSON.stringify(value) })}`;

describe('getPrefilledExpensePath', () => {
  it('keeps every value readable by the form', () => {
    const prefill = {
      name: '50% & 100%25 of "dinner" + tip #1',
      paymentDate: '2024-01-05',
      payingParticipantId: 'ann',
      allocations: [{ participantId: 'bob', value: 12.5 }],
    };

    const path = getPrefilledExpensePath('settlement-1', prefill);
    const { pathname, search } = new URL(path, 'http://localhost');

    expect(pathname).toBe('/settlements/settlement-1/expenses/create');
    expect(parseExpensePrefill(search)).toEqual(prefill);
  });
});

describe('parseExpensePrefill', () => {
  it('accepts a partial prefill', () => {
    expect(parseExpensePrefill(toSearch({ name: 'Taxi' }))).toEqual({ name: 'Taxi' });
  });

  it.each([
    ['a missing value', ''],
    ['an empty value', '?prefill='],
    ['broken JSON', '?prefill=%7Bname'],
    ['a value that is not an object', toSearch('Taxi')],
    ['null', toSearch(null)],
    ['a wrong name type', toSearch({ name: 5 })],
    ['an invalid date', toSearch({ paymentDate: '2024-13-45' })],
    ['a text amount', toSearch({ allocations: [{ participantId: 'ann', value: '5' }] })],
    ['a negative amount', toSearch({ allocations: [{ participantId: 'ann', value: -5 }] })],
    ['an infinite amount', '?prefill={"allocations":[{"participantId":"ann","value":1e999}]}'],
  ])('ignores %s', (_, search) => {
    expect(parseExpensePrefill(search)).toBeUndefined();
  });
});
