import { normalizeGroupName, normalizeInvitationCode, sortMembers } from '../../src/group/helper';
import { GroupErrorCode, MemberRole, type GroupMember } from '../../src/group/types';
import { memberId } from '../fixtures';

const aMember = (firstName: string | null, overrides: Partial<GroupMember> = {}): GroupMember => ({
  id: memberId(`member-${firstName ?? 'deleted'}`),
  firstName,
  role: MemberRole.MEMBER,
  isMe: false,
  ...overrides,
});

const getFirstNames = (members: GroupMember[]) => members.map((member) => member.firstName);

describe('sortMembers', () => {
  it('puts the admin first, then me, then the others by first name, deleted accounts last', () => {
    const members = [
      aMember(null),
      aMember('Emma'),
      aMember('Zoé', { isMe: true }),
      aMember('Fanny'),
      aMember('Élodie'),
      aMember('Yann', { role: MemberRole.ADMIN }),
    ];

    expect(getFirstNames(sortMembers(members))).toEqual([
      'Yann',
      'Zoé',
      'Élodie',
      'Emma',
      'Fanny',
      null,
    ]);
  });

  it('keeps me first when I am the admin, and leaves the given list as it was', () => {
    const members = [aMember('Ana'), aMember('Zoé', { isMe: true, role: MemberRole.ADMIN })];

    expect(getFirstNames(sortMembers(members))).toEqual(['Zoé', 'Ana']);
    expect(getFirstNames(members)).toEqual(['Ana', 'Zoé']);
  });

  it('keeps the order received between two deleted accounts', () => {
    const members = [
      aMember(null, { id: memberId('member-1') }),
      aMember(null, { id: memberId('member-2') }),
    ];

    expect(sortMembers(members)).toEqual(members);
  });
});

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
