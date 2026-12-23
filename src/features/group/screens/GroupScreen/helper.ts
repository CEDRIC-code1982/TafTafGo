import type { GroupContent, GroupMemberItem, InvitationContent } from './types';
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

const toMemberItem = (member: GroupMember): GroupMemberItem => ({
  id: member.id,
  name: getMemberName(member),
  initial: getInitial(member.firstName),
  isAdmin: member.role === MemberRole.ADMIN,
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

/** A group as its screen shows it at `currentTime`, in milliseconds. */
export const toGroupContent = (details: GroupDetails, currentTime: number): GroupContent => ({
  members: details.members.map(toMemberItem),
  invitation: toInvitationContent(details, currentTime),
  isAdmin: isMyGroupToManage(details),
});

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
