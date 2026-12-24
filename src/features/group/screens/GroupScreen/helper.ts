import type { GroupContent, GroupMemberItem, InvitationContent, SuccessorItem } from './types';
import { getInitial } from '../../../../components/Avatar';
import { formatDate, formatInvitationCode, FR } from '../../../../locales';
import {
  DomainErrorCode,
  GroupErrorCode,
  MemberRole,
  type GroupDetails,
  type GroupError,
  type GroupMember,
} from '@taftafgo/domain/types';

const getMemberName = (member: GroupMember): string => {
  if (member.isMe) {
    return FR.group.me;
  }

  return member.firstName ?? FR.today.formerMember;
};

const toMemberItem = (member: GroupMember, isManagedByMe: boolean): GroupMemberItem => ({
  id: member.id,
  name: getMemberName(member),
  initial: getInitial(member.firstName),
  isAdmin: member.role === MemberRole.ADMIN,
  canRemove: isManagedByMe && !member.isMe,
});

const isMyGroupToManage = (details: GroupDetails): boolean =>
  details.members.some((member) => member.isMe && member.role === MemberRole.ADMIN);

/** What to do without a working code: the admin creates one, the others ask the admin. */
const getInvitationHint = (details: GroupDetails): string => {
  if (isMyGroupToManage(details)) {
    return FR.invitation.adminHint;
  }
  const admin = details.members.find((member) => member.role === MemberRole.ADMIN);

  return FR.invitation.askAdmin(admin?.firstName ?? FR.invitation.unnamedAdmin);
};

/** The code shows only while it works: an expired one would be shared for nothing. */
const toInvitationContent = (details: GroupDetails, currentTime: number): InvitationContent => {
  const invitation = details.invitation;
  if (invitation === null || Date.parse(invitation.expiresAt) <= currentTime) {
    return { isValid: false, hint: getInvitationHint(details) };
  }

  return {
    isValid: true,
    code: formatInvitationCode(invitation.code),
    expiryLabel: FR.invitation.expiry(formatDate(new Date(invitation.expiresAt))),
  };
};

const toSuccessorItem = (member: GroupMember): SuccessorItem => {
  const name = getMemberName(member);

  return {
    id: member.id,
    name,
    initial: getInitial(member.firstName),
    request: { successorId: member.id, warning: FR.group.leaveWarningWithSuccessor(name) },
  };
};

/**
 * How the user leaves the group. Its only admin names a replacement first, unless nobody else is
 * left; a deleted account can neither replace them nor keep the group alive.
 */
const toLeaveContent = (
  details: GroupDetails,
): Pick<GroupContent, 'leaveRequest' | 'successors'> => {
  const others = details.members.filter((member) => !member.isMe && member.firstName !== null);
  if (others.length === 0) {
    return {
      leaveRequest: { successorId: null, warning: FR.group.leaveWarningForLastMember },
      successors: [],
    };
  }
  const hasOtherAdmin = others.some((member) => member.role === MemberRole.ADMIN);
  if (isMyGroupToManage(details) && !hasOtherAdmin) {
    return { leaveRequest: null, successors: others.map(toSuccessorItem) };
  }

  return {
    leaveRequest: { successorId: null, warning: FR.group.leaveWarning },
    successors: [],
  };
};

/** A group as its screen shows it at `currentTime`, in milliseconds. */
export const toGroupContent = (details: GroupDetails, currentTime: number): GroupContent => {
  const isAdmin = isMyGroupToManage(details);

  return {
    members: details.members.map((member) => toMemberItem(member, isAdmin)),
    invitation: toInvitationContent(details, currentTime),
    isAdmin,
    ...toLeaveContent(details),
  };
};

/** Why the user could not leave, in words they can act on. */
export const toLeaveErrorMessage = (error: GroupError): string => {
  switch (error.code) {
    case DomainErrorCode.OFFLINE:
      return FR.group.offline;
    case GroupErrorCode.TRIP_UPCOMING:
      return FR.group.leaveTripUpcoming;
    case GroupErrorCode.TRIP_TO_VALIDATE:
      return FR.group.leaveTripToValidate;
    case GroupErrorCode.BALANCE_NOT_SETTLED:
      return FR.group.leaveBalanceNotSettled;
    case GroupErrorCode.TRANSFER_PENDING:
      return FR.group.leaveTransferPending;
    case GroupErrorCode.SUCCESSOR_REQUIRED:
      return FR.group.leaveSuccessorRequired;
    case GroupErrorCode.NOT_ADMIN:
      return FR.group.leaveNotAdmin;
    case DomainErrorCode.NOT_FOUND:
      return FR.group.leaveSuccessorGone;
    case DomainErrorCode.FORBIDDEN:
      return FR.group.leaveNotMember;
    default:
      return FR.group.unexpected;
  }
};

/** Why a member could not be removed, in words the admin can act on. */
export const toRemoveErrorMessage = (error: GroupError): string => {
  switch (error.code) {
    case DomainErrorCode.OFFLINE:
      return FR.group.offline;
    case GroupErrorCode.TRIP_UPCOMING:
      return FR.group.removeTripUpcoming;
    case GroupErrorCode.TRIP_TO_VALIDATE:
      return FR.group.removeTripToValidate;
    case GroupErrorCode.BALANCE_NOT_SETTLED:
      return FR.group.removeBalanceNotSettled;
    case GroupErrorCode.TRANSFER_PENDING:
      return FR.group.removeTransferPending;
    case GroupErrorCode.NOT_ADMIN:
    case DomainErrorCode.FORBIDDEN:
      return FR.group.removeNotAdmin;
    case DomainErrorCode.NOT_FOUND:
      return FR.group.removeGone;
    default:
      return FR.group.unexpected;
  }
};

/** Why a new code could not be created, in words the user can act on. */
export const toRenewErrorMessage = (error: GroupError): string => {
  switch (error.code) {
    case DomainErrorCode.OFFLINE:
      return FR.invitation.offline;
    case GroupErrorCode.NOT_ADMIN:
      return FR.invitation.notAdmin;
    case DomainErrorCode.FORBIDDEN:
    case DomainErrorCode.NOT_FOUND:
      return FR.invitation.notMember;
    default:
      return FR.invitation.unexpected;
  }
};
