import type { TripChange } from '../types/tripChange';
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
   * The trips of the day, the first screen of a member of a group. `tripChange` is what the user
   * just did with their own trip, which the screen confirms.
   */
  Today: { tripChange?: TripChange } | undefined;
  /**
   * « Je conduis », shown as a modal over the day: a trip to offer, or the one the user already
   * drives on `date`, to change or cancel.
   */
  ProposeTrip: { date?: LocalDate } | undefined;
};
