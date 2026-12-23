import type { ScreenState } from '../../../../types/screenState';
import type { TripError } from '@taftafgo/domain/types';

/** Someone the driver ticks when they rode, whether they had a seat or were added. */
export interface AttendanceItem {
  id: string;
  name: string;
  initial: string;
  isAboard: boolean;
  /** What being absent means for them; null for someone aboard. */
  note: string | null;
  /** Nobody else can be ticked once the car is full. */
  isDisabled: boolean;
}

/** A colleague of the group without a seat in this car, whom the driver can add. */
export interface ColleagueItem {
  id: string;
  name: string;
  initial: string;
  /** Why they cannot be added; null when they can. */
  note: string | null;
  isDisabled: boolean;
}

/** The colleagues to add; the notice stands for the list while it loads, fails or is empty. */
export interface ColleagueListContent {
  items: ColleagueItem[];
  notice: string | null;
}

/** « 8,00 € ÷ 3 = 2,67 € par passager », then who owes what in a sentence. */
export interface SplitSummary {
  text: string;
  /** The share, in bold after the text. */
  emphasis?: string;
  explanation: string;
}

export interface ValidateTripContent {
  sectionTitle: string;
  driverInitial: string;
  attendees: AttendanceItem[];
  isCarFull: boolean;
  /** Null when these people cannot share the price, e.g. when they are too many. */
  split: SplitSummary | null;
}

export interface ValidateTripViewModel {
  overline: string;
  state: ScreenState<ValidateTripContent, TripError>;
  /** Whether the trip is validated already: the form then corrects it. */
  isCorrecting: boolean;
  /** Whether people had a seat but nobody is ticked: the screen asks before it validates. */
  isAloneConfirmationNeeded: boolean;
  /** Null as long as the driver has not asked for the list. */
  colleagues: ColleagueListContent | null;
  /** Why the server refused the last attempt. */
  submitError: string | null;
  isSubmitting: boolean;
  isCancelling: boolean;
  onToggle: (memberId: string) => void;
  onShowColleagues: () => void;
  onAddColleague: (memberId: string) => void;
  onSubmit: () => void;
  onCancelTrip: () => void;
}
