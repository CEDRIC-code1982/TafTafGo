import type { GroupOption } from '../../../../components/GroupPicker';
import type { ScreenState } from '../../../../types/screenState';
import type { GroupError } from '@taftafgo/domain/types';

/** One member of the group, ready to display. */
export interface GroupMemberItem {
  id: string;
  /** The first name, « Toi » for the user, « Ancien membre » once the account is deleted. */
  name: string;
  /** The letter of the avatar. */
  initial: string;
  isAdmin: boolean;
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
  /** A new code is being created. */
  isRenewing: boolean;
  /** True only while a pull-to-refresh loads the group again. */
  isRefreshing: boolean;
  isSigningOut: boolean;
  onRefresh: () => void;
  onSelectGroup: (groupId: string) => void;
  onShare: () => void;
  /** Creates a new code; the previous one stops working at once. */
  onRenew: () => void;
  onSignOut: () => void;
}
