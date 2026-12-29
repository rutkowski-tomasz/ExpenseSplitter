import { describe, expect, it } from 'vitest';
import {
  getExistingSettlementValues,
  getNewSettlementValues,
  toCreateSettlementRequest,
  toUpdateSettlementBody,
} from './settlement-form-values';

const settlement = {
  id: 'settlement-1',
  name: 'Trip',
  inviteCode: 'abc23XYZ',
  etag: 'version-1',
  totalCost: 0,
  creatorUserId: 'user-1',
  participants: [
    { id: 'ann', nickname: 'Ann', hasAnyExpenses: true },
    { id: 'bob', nickname: 'Sam', hasAnyExpenses: false },
    { id: 'cid', nickname: 'Sam', hasAnyExpenses: false },
  ],
};

describe('creating a settlement', () => {
  it('starts with the current user', () => {
    expect(getNewSettlementValues('Ann')).toEqual({ name: '', participants: [{ id: null, nickname: 'Ann' }] });
    expect(getNewSettlementValues(null).participants).toEqual([{ id: null, nickname: '' }]);
  });

  it('sends the names and leaves out blank rows', () => {
    const participants = ['Ann', '', 'Bob'].map(nickname => ({ id: null, nickname }));

    expect(toCreateSettlementRequest({ name: 'Trip', participants })).toEqual({
      name: 'Trip',
      participantNames: ['Ann', 'Bob'],
    });
  });
});

describe('updating a settlement', () => {
  it('keeps the id of a renamed participant', () => {
    const { name, participants } = getExistingSettlementValues(settlement);
    const [ann, ...others] = participants;

    const body = toUpdateSettlementBody({ name, participants: [{ ...ann, nickname: 'Anna' }, ...others] });

    expect(body.participants[0]).toEqual({ id: 'ann', nickname: 'Anna' });
  });

  it('keeps participants with the same nickname apart', () => {
    const body = toUpdateSettlementBody(getExistingSettlementValues(settlement));

    expect(body).toEqual({
      name: 'Trip',
      participants: [
        { id: 'ann', nickname: 'Ann' },
        { id: 'bob', nickname: 'Sam' },
        { id: 'cid', nickname: 'Sam' },
      ],
    });
  });

  it('sends added participants without an id and leaves out blank rows', () => {
    const { name, participants } = getExistingSettlementValues(settlement);
    const added = [{ id: null, nickname: 'Dee' }, { id: null, nickname: '' }];

    const body = toUpdateSettlementBody({ name, participants: [...participants, ...added] });

    expect(body.participants.slice(3)).toEqual([{ id: null, nickname: 'Dee' }]);
  });
});
