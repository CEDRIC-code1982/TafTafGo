import type { ScreenState } from '../../../../types/screenState';
import type { SettlementError, TripId } from '@taftafgo/domain/types';

/** One validated trip of the user, ready to display. */
export interface MonthTripItem {
  id: TripId;
  /** « lun ». */
  weekday: string;
  dayNumber: string;
  /** « Voiture de Léa », « Ta voiture » when the user drove. */
  title: string;
  /** « 8,00 € ÷ 3 · Claire, Paul »: how the price was shared, with the passengers of the user. */
  details: string;
  /** Why a trip of another month counts in this one, null for a trip of the month. */
  lateNote: string | null;
  /** « −2,67 € » or « +5,34 € ». */
  amount: string;
  isOwedToMe: boolean;
  /** The whole row in one sentence, the amount in words: a screen reader may skip its sign. */
  accessibilityLabel: string;
}

/** The totals of the month: what the user owes, what they are owed, and the difference. */
export interface MonthSummaryItem {
  /** « Tes parts · 9 trajets en passager ». */
  passengerLabel: string;
  passengerAmount: string;
  /** « Tes passagers · 3 trajets en conducteur ». */
  driverLabel: string;
  driverAmount: string;
  balanceAmount: string;
}

/** What the screen of a month shows once loaded, ready to display. */
export interface MonthTripsContent {
  summary: MonthSummaryItem;
  trips: MonthTripItem[];
  /** The user drove at least once: their own share deserves an explanation. */
  hasDriven: boolean;
}

/** What useMonthTripsViewModel hands to MonthTripsView. */
export interface MonthTripsViewModel {
  /** « Trajets de novembre ». */
  title: string;
  state: ScreenState<MonthTripsContent, SettlementError>;
  /** False while it is not known, and when it could not be checked: nothing is offered then. */
  canCreateStatement: boolean;
}
