import type { NavigatorScreenParams } from '@react-navigation/native';

import type { NewGroup } from '../state';
import type { NotificationAudience } from '../types/notificationAudience';
import type { TripChange } from '../types/tripChange';
import type { GroupId, LocalDate, LocalMonth, TripId } from '@taftafgo/domain/types';

/** Tabs of the app and the params each one takes. */
export type TabParamList = {
  /**
   * The trips of the day, the first screen of a member of a group. `tripChange` is what the user
   * just did with their own trip, which the screen confirms.
   */
  Today: { tripChange?: TripChange } | undefined;
  /** « Ma semaine »: the trips and the plans of the user, this week and the next. */
  Week: undefined;
  /** The balances and transfers of the group `groupId`, or of the first one. */
  Balances: { groupId?: string } | undefined;
  /** The members of a group and its invitation code: the group `groupId`, or the first one. */
  Group: { groupId?: string } | undefined;
};

/** Screens of the modal that joins or creates another group, and the params each one takes. */
export type OtherGroupParamList = {
  JoinOtherGroup: undefined;
  CreateOtherGroup: undefined;
  /** The group just created, with its invitation code to share. */
  OtherGroupCreated: { group: NewGroup };
};

/** Screens of the modal « Mon compte », and the params each one takes. */
export type AccountParamList = {
  MyAccount: undefined;
  /** What deleting the account does, before the last confirmation. */
  DeleteAccount: undefined;
};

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
  /** The app of a member of a group, one tab per screen. */
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  /** One day of « Ma semaine », shown as a modal: what the user plans, and the cars of that day. */
  Day: { date: LocalDate };
  /** « Ma semaine type », shown as a modal over the tabs. */
  TypicalWeek: undefined;
  /** My validated trips of a month of a group, shown as a modal over « Soldes ». */
  MonthTrips: { groupId: GroupId; month: LocalMonth };
  /** Every closed month of a group since the user joined it, shown as a modal over « Soldes ». */
  PastMonths: { groupId: GroupId };
  /** « Créer mon relevé »: the statement of a closed month, shown as a modal over its trips. */
  Statement: { groupId: GroupId; month: LocalMonth };
  /**
   * « Je conduis », shown as a modal over the tabs: a trip to offer, or the one the user already
   * drives on `date`, to change or cancel. Once done it goes back to « Jour J », or to the tab
   * `origin` it was opened from.
   */
  ProposeTrip: { date?: LocalDate; origin?: 'Week' } | undefined;
  /**
   * « Qui est vraiment monté ? », shown as a modal over the tabs: the driver says who rode in the
   * trip `tripId` of `date`, or corrects what they said.
   */
  ValidateTrip: { tripId: TripId; date: LocalDate };
  /**
   * « Activer les notifications ? », shown once per phone as a modal, right after the moment that
   * gives it a meaning to `audience`.
   */
  EnableNotifications: { audience: NotificationAudience };
  /** Joins or creates another group, shown as a modal over the tabs. */
  OtherGroup: NavigatorScreenParams<OtherGroupParamList> | undefined;
  /** « Mon compte », shown as a modal over the tabs, the first-name step or the group step. */
  Account: NavigatorScreenParams<AccountParamList> | undefined;
};
