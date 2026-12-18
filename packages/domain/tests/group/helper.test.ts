import { normalizeGroupName, normalizeInvitationCode } from '../../src/group/helper';
import { GroupErrorCode } from '../../src/group/types';

describe('normalizeGroupName', () => {
  it('trims the name', () => {
    expect(normalizeGroupName('  Équipe du matin ')._unsafeUnwrap()).toBe('Équipe du matin');
  });

  it('accepts 80 characters', () => {
    expect(normalizeGroupName('a'.repeat(80)).isOk()).toBe(true);
  });

  it.each(['', '   ', 'a'.repeat(81)])('refuses %p', (name) => {
    expect(normalizeGroupName(name)._unsafeUnwrapErr()).toEqual({
      code: GroupErrorCode.INVALID_GROUP_NAME,
    });
  });
});

describe('normalizeInvitationCode', () => {
  it.each([
    ['ABCD2345', 'ABCD2345'],
    ['abcd2345', 'ABCD2345'],
    ['ABCD-2345', 'ABCD2345'],
    [' abcd 2345 ', 'ABCD2345'],
  ])('turns %p into %p', (code, expected) => {
    expect(normalizeInvitationCode(code)._unsafeUnwrap()).toBe(expected);
  });

  // 0, 1, I, L and O are not in the alphabet; 7 and 9 characters are not codes.
  it.each(['ABCD0345', 'ABCD1345', 'ABCI2345', 'ABCL2345', 'ABCO2345', 'ABCD234', 'ABCD23456', ''])(
    'refuses %p without asking the server',
    (code) => {
      expect(normalizeInvitationCode(code)._unsafeUnwrapErr()).toEqual({
        code: GroupErrorCode.INVALID_CODE,
      });
    },
  );
});
