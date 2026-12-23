import {
  MemberRole,
  toGroupId,
  toMemberId,
  type GroupDetails,
  type GroupMember,
} from '@taftafgo/domain/types';

/** A plain member of a group for tests, someone else unless overridden. */
export const aGroupMember = (
  id: string,
  firstName: string | null,
  overrides: Partial<GroupMember> = {},
): GroupMember => ({
  id: toMemberId(id)._unsafeUnwrap(),
  firstName,
  role: MemberRole.MEMBER,
  isMe: false,
  ...overrides,
});

/**
 * A group of three for tests, Léa its admin and Sam the user, sorted as the domain sorts them. Its
 * code outlives any run of the tests. A test overrides it field by field.
 */
export const aGroupDetails = (overrides: Partial<GroupDetails> = {}): GroupDetails => ({
  id: toGroupId('group-1')._unsafeUnwrap(),
  name: 'Les Lève-tôt',
  members: [
    aGroupMember('lea', 'Léa', { role: MemberRole.ADMIN }),
    aGroupMember('sam', 'Sam', { isMe: true }),
    aGroupMember('paul', 'Paul'),
  ],
  invitation: { code: 'ABCD2345', expiresAt: '2099-01-15T12:00:00Z' },
  ...overrides,
});

/** The same group, seen by Léa who administers it. */
export const aGroupDetailsForAdmin = (overrides: Partial<GroupDetails> = {}): GroupDetails =>
  aGroupDetails({
    members: [
      aGroupMember('lea', 'Léa', { role: MemberRole.ADMIN, isMe: true }),
      aGroupMember('paul', 'Paul'),
    ],
    ...overrides,
  });
