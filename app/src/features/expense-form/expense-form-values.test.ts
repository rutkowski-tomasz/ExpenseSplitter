import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getExistingExpenseValues,
  getNewExpenseValues,
  getTotalAmount,
  isValidAmount,
  splitEqually,
  toRequestAllocations,
} from './expense-form-values';

const settlement = {
  id: 'settlement-1',
  name: 'Trip',
  inviteCode: 'abc23XYZ',
  etag: 'version-1',
  totalCost: 0,
  creatorUserId: 'user-1',
  claimedParticipantId: 'bob',
  participants: ['ann', 'bob', 'cid'].map(id => ({ id, nickname: id, hasAnyExpenses: false })),
};

const allocate = (...values: string[]) => values.map((value, index) => ({ participantId: `p${index}`, value }));
const getValues = (allocations: { value: unknown }[]) => allocations.map(({ value }) => value);

describe('isValidAmount', () => {
  it.each(['', '0', '0.5', '.5', '5.', '12.34', '1000'])('accepts %j', (value) => {
    expect(isValidAmount(value)).toBe(true);
  });

  it.each(['.', '-1', '1.234', '1e2', '1,5', 'abc', 'Infinity'])('rejects %j', (value) => {
    expect(isValidAmount(value)).toBe(false);
  });
});

describe('getTotalAmount', () => {
  it.each([
    [['', '0', ''], 0],
    [['0.1', '0.2'], 0.3],
    [['33.333333', '33.333333', '33.333334'], 100],
    [['10', '-5', 'abc'], 10],
  ])('adds up %j to %d', (values, expected) => {
    expect(getTotalAmount(allocate(...values))).toBe(expected);
  });
});

describe('splitEqually', () => {
  it.each([
    [['100', '', ''], ['33.34', '33.33', '33.33']],
    [['100', '0.01', ''], ['33.34', '33.34', '33.33']],
    [['0.01', '', ''], ['0.01', '0.00', '0.00']],
    [['9', '1'], ['5.00', '5.00']],
    [['8.29'], ['8.29']],
  ])('splits %j into %j', (values, expected) => {
    expect(getValues(splitEqually(allocate(...values)))).toEqual(expected);
  });

  it.each([1, 2, 3, 6, 7, 11, 13])('keeps the total for %d people', (count) => {
    const allocations = allocate('1234.57', ...Array(count - 1).fill(''));

    expect(getTotalAmount(splitEqually(allocations))).toBe(1234.57);
  });

  it('gives the same result when repeated', () => {
    const allocations = splitEqually(allocate('100', '', ''));

    expect(splitEqually(allocations)).toEqual(allocations);
  });
});

describe('toRequestAllocations', () => {
  it('leaves out people without an amount', () => {
    expect(toRequestAllocations(allocate('12.5', '', '0', '0.00', '0.01'))).toEqual([
      { participantId: 'p0', value: 12.5 },
      { participantId: 'p4', value: 0.01 },
    ]);
  });
});

describe('getNewExpenseValues', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2024, 0, 5, 23, 30) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with today, the claimed participant and an empty amount for everyone', () => {
    expect(getNewExpenseValues(settlement)).toEqual({
      name: '',
      paymentDate: '2024-01-05',
      payingParticipantId: 'bob',
      allocations: [
        { participantId: 'ann', value: '' },
        { participantId: 'bob', value: '' },
        { participantId: 'cid', value: '' },
      ],
    });
  });

  it('applies the prefill', () => {
    const prefill = {
      name: 'Settlement payment',
      paymentDate: '2024-01-02',
      payingParticipantId: 'cid',
      allocations: [{ participantId: 'ann', value: 12.5 }],
    };

    expect(getNewExpenseValues(settlement, prefill)).toEqual({
      ...prefill,
      allocations: [
        { participantId: 'ann', value: '12.5' },
        { participantId: 'bob', value: '' },
        { participantId: 'cid', value: '' },
      ],
    });
  });

  it('ignores prefilled people who are not in the settlement', () => {
    const values = getNewExpenseValues(settlement, {
      payingParticipantId: 'eve',
      allocations: [{ participantId: 'eve', value: 5 }],
    });

    expect(values.payingParticipantId).toBe('bob');
    expect(values.allocations.map(({ participantId }) => participantId)).toEqual(['ann', 'bob', 'cid']);
  });

  it('falls back to the first participant when nobody is claimed', () => {
    expect(getNewExpenseValues({ ...settlement, claimedParticipantId: undefined }).payingParticipantId).toBe('ann');
  });
});

describe('getExistingExpenseValues', () => {
  it('lists every participant, including those outside the expense', () => {
    const expense = {
      id: 'expense-1',
      title: 'Dinner',
      amount: 30.5,
      settlementId: settlement.id,
      paymentDate: '2024-01-02',
      payingParticipantId: 'ann',
      allocations: [{ id: 'allocation-1', participantId: 'bob', amount: 30.5 }],
    };

    expect(getExistingExpenseValues(settlement, expense)).toEqual({
      name: 'Dinner',
      paymentDate: '2024-01-02',
      payingParticipantId: 'ann',
      allocations: [
        { participantId: 'ann', value: '' },
        { participantId: 'bob', value: '30.5' },
        { participantId: 'cid', value: '' },
      ],
    });
  });
});
