import type { LocalDate } from '@taftafgo/domain/types';

/** Screens of the root stack and the params each one takes. */
export type RootStackParamList = {
  SignIn: undefined;
  /** Opened by a sign-in link; `code` is missing when the server sends an error instead. */
  SignInCallback: { code?: string } | undefined;
  /** The account is loading, or could not load and can be retried. */
  AccountSetup: undefined;
  FirstName: undefined;
  JoinGroup: undefined;
  CreateGroup: undefined;
  /** The group just created, with its invitation code to share. */
  GroupCreated: undefined;
  /**
   * The trips of the day, the first screen of a member of a group. `proposedDate` is the day of
   * the trip the user just offered, which the screen confirms.
   */
  Today: { proposedDate?: LocalDate } | undefined;
  /** « Je conduis »: a trip to offer, shown as a modal over the day. */
  ProposeTrip: undefined;
};
