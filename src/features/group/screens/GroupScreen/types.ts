import type { GroupOption } from '../../../../components/GroupPicker';
import type { ScreenState } from '../../../../types/screenState';
import type { GroupError, MemberId } from '@taftafgo/domain/types';

/** One member of the group, ready to display. */
export interface GroupMemberItem {
  id: MemberId;
  /** The first name, « Toi » for the user, « Ancien membre » once the account is deleted. */
  name: string;
  /** The letter of the avatar. */
  initial: string;
  isAdmin: boolean;
  /** The user administers the group and may remove this member. */
  canRemove: boolean;
}

/** What leaving the group asks to confirm. */
export interface LeaveRequest {
  /** Who becomes admin, null when nobody has to. */
  successorId: MemberId | null;
  /** What leaving changes, for the confirmation. */
  warning: string;
}

/** A member who may become admin in place of the user. */
export interface SuccessorItem {
  id: MemberId;
  name: string;
  /** The letter of the avatar. */
  initial: string;
  /** What to confirm once this member is chosen. */
  request: LeaveRequest;
}

/** The code to share, or what to do about it once it no longer works. */
export type InvitationContent =
  { isValid: true; code: string; expiryLabel: string } | { isValid: false; hint: string };

/** What the screen of a group shows once loaded, ready to display. */
export interface GroupContent {
  members: GroupMemberItem[];
  invitation: InvitationContent;
  /** The user administers the group: they can replace its code. */
  isAdmin: boolean;
  /** What to confirm to leave, null when a replacement has to be chosen first. */
  leaveRequest: LeaveRequest | null;
  /** Who may replace the user as admin, nobody when no replacement is needed. */
  successors: SuccessorItem[];
}

/** What useGroupViewModel hands to GroupView. */
export interface GroupViewModel {
  /** The name of the group, « Groupe » until it is known. */
  title: string;
  /** « 6 membres », null until the group is known. */
  subtitle: string | null;
  /** The groups to switch between, none when the user belongs to a single one. */
  groups: GroupOption[];
  state: ScreenState<GroupContent, GroupError>;
  /** Why the last code could not be created, null when there is nothing to say. */
  actionError: string | null;
  /** Why the last member could not be removed, null when there is nothing to say. */
  memberError: string | null;
  /** Why the user could not leave the group, null when there is nothing to say. */
  leaveError: string | null;
  /** What to do when the phone has no mail app to report a problem with, or null. */
  reportError: string | null;
  /** A new code is being created. */
  isRenewing: boolean;
  /** The user is choosing who becomes admin before leaving. */
  isChoosingSuccessor: boolean;
  isLeaving: boolean;
  /** The member being removed, null when nobody is. */
  removingMemberId: MemberId | null;
  /** True only while a pull-to-refresh loads the group again. */
  isRefreshing: boolean;
  onRefresh: () => void;
  onShare: () => void;
  /** Creates a new code; the previous one stops working at once. */
  onRenew: () => void;
  /** Starts the choice of the next admin. */
  onChooseSuccessor: () => void;
  /** Gives up the choice of the next admin: the user stays. */
  onCancelLeave: () => void;
  /** Leaves the group, naming its next admin when it needs one. */
  onLeave: (successorId: MemberId | null) => void;
  onRemoveMember: (memberId: MemberId) => void;
  /** Opens a message to complete in the mail app of the phone. */
  onReport: () => void;
}
