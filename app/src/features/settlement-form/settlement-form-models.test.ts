import { describe, expect, it } from 'vitest';
import { settlementFormSchema } from './settlement-form-models';

const getIssues = (form: unknown) =>
  settlementFormSchema.safeParse(form).error?.issues.map(({ path, message }) => [path.join('.'), message]);

describe('settlementFormSchema', () => {
  it('trims names', () => {
    const form = { name: ' Trip ', participants: [{ id: 'ann', nickname: ' Ann ' }] };

    expect(settlementFormSchema.parse(form)).toEqual({ name: 'Trip', participants: [{ id: 'ann', nickname: 'Ann' }] });
  });

  it('rejects a blank settlement name', () => {
    expect(getIssues({ name: '   ', participants: [{ id: null, nickname: 'Ann' }] })).toEqual([
      ['name', 'Please enter a settlement name'],
    ]);
  });

  it('allows added rows that were left blank', () => {
    const participants = [{ id: null, nickname: 'Ann' }, { id: null, nickname: ' ' }];

    expect(getIssues({ name: 'Trip', participants })).toBeUndefined();
  });

  it('requires a name for the first participant and for existing ones', () => {
    const participants = [
      { id: null, nickname: ' ' },
      { id: null, nickname: 'Bob' },
      { id: 'cid', nickname: '' },
    ];

    expect(getIssues({ name: 'Trip', participants })).toEqual([
      ['participants.0.nickname', 'Please enter a name'],
      ['participants.2.nickname', 'Please enter a name'],
    ]);
  });
});
