import type { ResultAsync } from 'neverthrow';

import type { MonthBalance } from '../settlement/types';
import type { DomainErrorCode, GroupId, MemberId, Money } from '../shared/types';

export interface AccountError {
  code: DomainErrorCode;
}

/** The member who becomes admin in place of the account to delete. */
export interface GroupSuccessor {
  memberId: MemberId;
  /** Null while this member has not given a first name. */
  firstName: string | null;
}

/** What deleting the account does in one group, computed by the server. */
export interface GroupDeparture {
  groupId: GroupId;
  groupName: string;
  /** Upcoming trips the user drives: cancelled. */
  upcomingTripCount: number;
  /** Upcoming trips the user is a passenger of: their seat is freed. */
  freedSeatCount: number;
  /** Past trips the user drove and never validated: cancelled, nobody pays them. */
  pastTripCount: number;
  /** Balance of the months not closed yet: it stays, and is settled at the next closing. */
  openBalance: MonthBalance;
  /** Transfers the user still has to pay. */
  owedCents: Money;
  /** Transfers the user has not confirmed receiving. */
  dueCents: Money;
  /** Null when the group keeps its admins, or is erased. */
  successor: GroupSuccessor | null;
  /** True when no one else with an account is tied to the group: all of it is erased. */
  isGroupErased: boolean;
}

/** Port to the account of the signed-in user, stored on the server. */
export interface AccountRepository {
  /** One entry per group the account is still tied to; none when it has no group. */
  previewDeletion: () => ResultAsync<GroupDeparture[], AccountError>;
  /** Deletes the account at once, in every group, or changes nothing. */
  deleteMine: () => ResultAsync<void, AccountError>;
}

export interface AccountServiceParams {
  accountRepository: AccountRepository;
}

export interface AccountService {
  previewDeletion: () => ResultAsync<GroupDeparture[], AccountError>;
  deleteMyAccount: () => ResultAsync<void, AccountError>;
}
