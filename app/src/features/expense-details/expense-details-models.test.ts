import { describe, expect, it } from 'vitest';
import { getEqualShare } from './expense-details-models';

const allocate = (amounts: number[]) => amounts.map(amount => ({ amount }));

describe('getEqualShare', () => {
  it.each([
    [[10, 10], 10],
    [[25.5], 25.5],
    [[0.3, 0.31], 0.305],
  ])('returns the share of %j', (amounts, expected) => {
    expect(getEqualShare(allocate(amounts))).toBeCloseTo(expected, 10);
  });

  it('allows for the cent left over from an equal split', () => {
    expect(getEqualShare(allocate([33.34, 33.33, 33.33]))).toBeCloseTo(100 / 3, 10);
  });

  it.each([[[]], [[10, 20]], [[10, 10.02]], [[10, 0]]])('returns nothing for %j', (amounts) => {
    expect(getEqualShare(allocate(amounts))).toBeUndefined();
  });
});
