import type { ScreenState } from '../../../../types/screenState';
import type { AccountError } from '@taftafgo/domain/types';

/** One consequence of the deletion in a group. */
export interface DepartureLine {
  id: string;
  text: string;
}

/** What the deletion does in one group, ready to show. */
export interface GroupDepartureItem {
  id: string;
  name: string;
  lines: DepartureLine[];
}

export interface DeleteAccountContent {
  /** Empty when the account has no group: it can be deleted all the same. */
  groups: GroupDepartureItem[];
}

export interface DeleteAccountViewModel {
  state: ScreenState<DeleteAccountContent, AccountError>;
  isDeleting: boolean;
  /** Why the last attempt failed, or null. */
  error: string | null;
  onDelete: () => void;
}
