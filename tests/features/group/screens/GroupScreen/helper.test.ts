import {
  aGroupDetails,
  aGroupDetailsForAdmin,
  aGroupMember,
} from '../../../../utils/groupFixtures';
import { toGroupContent, toRenewErrorMessage } from '@/features/group/screens/GroupScreen/helper';
import { DomainErrorCode, GroupErrorCode, MemberRole } from '@taftafgo/domain/types';

const EXPIRES_AT = '2026-12-25T12:00:00Z';
const EXPIRY_TIME = Date.parse(EXPIRES_AT);
const INVITATION = { code: 'ABCD2345', expiresAt: EXPIRES_AT };

describe('toGroupContent', () => {
  it('lists the members in order, the user as « Toi » with their own initial', () => {
    const content = toGroupContent(aGroupDetails(), EXPIRY_TIME);

    expect(content.members).toEqual([
      { id: 'lea', name: 'Léa', initial: 'L', isAdmin: true },
      { id: 'sam', name: 'Toi', initial: 'S', isAdmin: false },
      { id: 'paul', name: 'Paul', initial: 'P', isAdmin: false },
    ]);
    expect(content.isAdmin).toBe(false);
  });

  it('names a member who deleted their account', () => {
    const details = aGroupDetails({ members: [aGroupMember('gone', null)] });

    expect(toGroupContent(details, EXPIRY_TIME).members).toEqual([
      { id: 'gone', name: 'Ancien membre', initial: '?', isAdmin: false },
    ]);
  });

  it('shows the code in two blocks until the instant it expires', () => {
    const details = aGroupDetails({ invitation: INVITATION });

    expect(toGroupContent(details, EXPIRY_TIME - 1).invitation).toEqual({
      isValid: true,
      code: 'ABCD-2345',
      expiryLabel: 'Valable jusqu’au 25 décembre.',
    });
    expect(toGroupContent(details, EXPIRY_TIME).invitation.isValid).toBe(false);
  });

  it('sends a member to the admin once the code no longer works', () => {
    const details = aGroupDetails({ invitation: INVITATION });

    expect(toGroupContent(details, EXPIRY_TIME).invitation).toEqual({
      isValid: false,
      hint: 'Demande un nouveau code à Léa.',
    });
  });

  it('sends a member to the admin without a name when it is gone', () => {
    const details = aGroupDetails({
      invitation: null,
      members: [aGroupMember('gone', null, { role: MemberRole.ADMIN })],
    });

    expect(toGroupContent(details, EXPIRY_TIME).invitation).toEqual({
      isValid: false,
      hint: 'Demande un nouveau code à l’admin du groupe.',
    });
  });

  it('invites the admin to create a code when there is none', () => {
    const content = toGroupContent(aGroupDetailsForAdmin({ invitation: null }), EXPIRY_TIME);

    expect(content.isAdmin).toBe(true);
    expect(content.invitation).toEqual({
      isValid: false,
      hint: 'Crée un nouveau code pour inviter tes collègues.',
    });
  });
});

describe('toRenewErrorMessage', () => {
  it.each([
    [DomainErrorCode.OFFLINE, 'Pas de réseau : réessaie une fois connecté.'],
    [GroupErrorCode.NOT_ADMIN, 'Seul l’admin du groupe peut créer un nouveau code.'],
    [DomainErrorCode.FORBIDDEN, 'Tu ne fais plus partie de ce groupe.'],
    [DomainErrorCode.NOT_FOUND, 'Tu ne fais plus partie de ce groupe.'],
    [DomainErrorCode.UNEXPECTED, 'Le code n’a pas pu être créé. Réessaie dans un instant.'],
  ])('puts %s in words', (code, message) => {
    expect(toRenewErrorMessage({ code })).toBe(message);
  });
});
