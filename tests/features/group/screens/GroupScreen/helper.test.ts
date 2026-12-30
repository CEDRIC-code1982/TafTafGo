import {
  aGroupDetails,
  aGroupDetailsForAdmin,
  aGroupMember,
} from '../../../../utils/groupFixtures';
import {
  toGroupContent,
  toLeaveErrorMessage,
  toRemoveErrorMessage,
  toRenewErrorMessage,
} from '@/features/group/screens/GroupScreen/helper';
import { FR } from '@/locales';
import { DomainErrorCode, GroupErrorCode, MemberRole } from '@taftafgo/domain/types';

const EXPIRES_AT = '2026-12-25T12:00:00Z';
const EXPIRY_TIME = Date.parse(EXPIRES_AT);
const INVITATION = { code: 'ABCD2345', expiresAt: EXPIRES_AT };

describe('toGroupContent', () => {
  it('lists the members in order, the user as « Toi » with their own initial', () => {
    const content = toGroupContent(aGroupDetails(), EXPIRY_TIME);

    expect(content.members).toEqual([
      { id: 'lea', name: 'Léa', initial: 'L', isAdmin: true, canRemove: false },
      { id: 'sam', name: 'Toi', initial: 'S', isAdmin: false, canRemove: false },
      { id: 'paul', name: 'Paul', initial: 'P', isAdmin: false, canRemove: false },
    ]);
    expect(content.isAdmin).toBe(false);
  });

  it('names a member who deleted their account', () => {
    const details = aGroupDetails({ members: [aGroupMember('gone', null)] });

    expect(toGroupContent(details, EXPIRY_TIME).members).toEqual([
      { id: 'gone', name: 'Ancien membre', initial: '?', isAdmin: false, canRemove: false },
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

  it('lets the admin remove anyone but themselves', () => {
    const content = toGroupContent(aGroupDetailsForAdmin(), EXPIRY_TIME);

    expect(content.members.map((member) => [member.id, member.canRemove])).toEqual([
      ['lea', false],
      ['paul', true],
    ]);
  });

  it('lets a member leave without naming anyone', () => {
    const content = toGroupContent(aGroupDetails(), EXPIRY_TIME);

    expect(content.leaveRequest).toEqual({
      successorId: null,
      warning:
        'Tu ne verras plus ses trajets ni ses soldes. Si tu as besoin d’un relevé pour ton employeur, crée-le avant de partir : ce ne sera plus possible après. Pour le mois en cours, attends sa clôture.',
    });
    expect(content.successors).toEqual([]);
  });

  it('asks the only admin to name a replacement, never a deleted account', () => {
    const members = [...aGroupDetailsForAdmin().members, aGroupMember('gone', null)];
    const content = toGroupContent(aGroupDetailsForAdmin({ members }), EXPIRY_TIME);

    expect(content.leaveRequest).toBeNull();
    expect(content.successors).toEqual([
      {
        id: 'paul',
        name: 'Paul',
        initial: 'P',
        request: {
          successorId: 'paul',
          warning:
            'Paul deviendra admin du groupe. Tu ne verras plus ses trajets ni ses soldes. Si tu as besoin d’un relevé pour ton employeur, crée-le avant de partir : ce ne sera plus possible après. Pour le mois en cours, attends sa clôture.',
        },
      },
    ]);
  });

  it('asks an admin for nobody when the group has another one', () => {
    const members = [
      aGroupMember('lea', 'Léa', { role: MemberRole.ADMIN, isMe: true }),
      aGroupMember('paul', 'Paul', { role: MemberRole.ADMIN }),
    ];
    const content = toGroupContent(aGroupDetailsForAdmin({ members }), EXPIRY_TIME);

    expect(content.leaveRequest?.successorId).toBeNull();
    expect(content.successors).toEqual([]);
  });

  it('warns the last member that the group goes with them', () => {
    const members = [
      aGroupMember('lea', 'Léa', { role: MemberRole.ADMIN, isMe: true }),
      aGroupMember('gone', null),
    ];
    const content = toGroupContent(aGroupDetailsForAdmin({ members }), EXPIRY_TIME);

    expect(content.leaveRequest).toEqual({
      successorId: null,
      warning:
        'Il ne reste que toi : le groupe disparaîtra de l’app et son code ne marchera plus. Si tu as besoin d’un relevé pour ton employeur, crée-le avant de partir : ce ne sera plus possible après. Pour le mois en cours, attends sa clôture.',
    });
    expect(content.successors).toEqual([]);
  });
});

describe('toLeaveErrorMessage', () => {
  it.each([
    [DomainErrorCode.OFFLINE, FR.group.offline],
    [GroupErrorCode.TRIP_UPCOMING, FR.group.leaveTripUpcoming],
    [GroupErrorCode.TRIP_TO_VALIDATE, FR.group.leaveTripToValidate],
    [GroupErrorCode.BALANCE_NOT_SETTLED, FR.group.leaveBalanceNotSettled],
    [GroupErrorCode.TRANSFER_PENDING, FR.group.leaveTransferPending],
    [GroupErrorCode.SUCCESSOR_REQUIRED, FR.group.leaveSuccessorRequired],
    [GroupErrorCode.NOT_ADMIN, FR.group.leaveNotAdmin],
    [DomainErrorCode.NOT_FOUND, FR.group.leaveSuccessorGone],
    [DomainErrorCode.FORBIDDEN, FR.group.leaveNotMember],
    [DomainErrorCode.UNEXPECTED, FR.group.unexpected],
  ])('puts %s in words', (code, message) => {
    expect(toLeaveErrorMessage({ code })).toBe(message);
  });
});

describe('toRemoveErrorMessage', () => {
  it.each([
    [DomainErrorCode.OFFLINE, FR.group.offline],
    [GroupErrorCode.TRIP_UPCOMING, FR.group.removeTripUpcoming],
    [GroupErrorCode.TRIP_TO_VALIDATE, FR.group.removeTripToValidate],
    [GroupErrorCode.BALANCE_NOT_SETTLED, FR.group.removeBalanceNotSettled],
    [GroupErrorCode.TRANSFER_PENDING, FR.group.removeTransferPending],
    [GroupErrorCode.NOT_ADMIN, FR.group.removeNotAdmin],
    [DomainErrorCode.FORBIDDEN, FR.group.removeNotAdmin],
    [DomainErrorCode.NOT_FOUND, FR.group.removeGone],
    [DomainErrorCode.UNEXPECTED, FR.group.unexpected],
  ])('puts %s in words', (code, message) => {
    expect(toRemoveErrorMessage({ code })).toBe(message);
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
