import { describe, expect, it } from 'vitest';
import { expenseFormSchema } from './expense-form-models';

const createForm = (...values: string[]) => ({
  name: 'Dinner',
  paymentDate: '2024-01-05',
  payingParticipantId: 'p0',
  allocations: values.map((value, index) => ({ participantId: `p${index}`, value })),
});

const getIssues = (form: unknown) =>
  expenseFormSchema.safeParse(form).error?.issues.map(({ path, message }) => [path.join('.'), message]);

describe('expenseFormSchema', () => {
  it.each([
    [['10', '', '0']],
    [['0.01', '0']],
  ])('accepts %j, where not everyone has an amount', (values) => {
    expect(getIssues(createForm(...values))).toBeUndefined();
  });

  it.each([
    [[]],
    [['', '']],
    [['0', '0.00']],
  ])('rejects %j, which has no total', (values) => {
    expect(getIssues(createForm(...values))).toEqual([
      ['allocations', 'Please enter an amount for at least one person'],
    ]);
  });

  it('points at the amount that is invalid', () => {
    expect(getIssues(createForm('10', '1e2'))).toEqual([
      ['allocations.1.value', 'Please enter a valid amount'],
    ]);
  });

  it('trims the name and rejects a blank one', () => {
    expect(expenseFormSchema.parse({ ...createForm('10'), name: '  Dinner ' }).name).toBe('Dinner');
    expect(getIssues({ ...createForm('10'), name: '   ' })).toEqual([['name', 'Please enter an expense name']]);
  });
});
