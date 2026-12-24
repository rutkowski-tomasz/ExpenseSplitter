import { describe, expect, it } from 'vitest';
import { joinSettlementFormSchema, parseInviteCode } from './join-settlement-models';

describe('parseInviteCode', () => {
  it.each([
    ['abc23XYZ', 'abc23XYZ'],
    ['  abc23XYZ\n', 'abc23XYZ'],
    ['https://app.example/settlements/join?inviteCode=abc23XYZ', 'abc23XYZ'],
    ['http://localhost:8080/settlements/join?ref=mail&inviteCode=abc23XYZ&x=1#top', 'abc23XYZ'],
    ['app.example/settlements/join?inviteCode=abc23XYZ#top', 'abc23XYZ'],
    ['/settlements/join?inviteCode=abc%2023', 'abc 23'],
    ['inviteCode=abc23XYZ', 'abc23XYZ'],
    ['https://app.example/settlements/join?inviteCode=', ''],
  ])('reads %j as %j', (value, expected) => {
    expect(parseInviteCode(value)).toBe(expected);
  });
});

describe('joinSettlementFormSchema', () => {
  it('submits the code from a pasted link', () => {
    const inviteCode = 'https://app.example/settlements/join?inviteCode=abc23XYZ';

    expect(joinSettlementFormSchema.parse({ inviteCode })).toEqual({ inviteCode: 'abc23XYZ' });
  });

  it.each(['', '   ', 'https://app.example/settlements/join?inviteCode='])('rejects %j', (inviteCode) => {
    const result = joinSettlementFormSchema.safeParse({ inviteCode });

    expect(result.error?.issues[0].message).toBe('Please enter an invite code');
  });
});
