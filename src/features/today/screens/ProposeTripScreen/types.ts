import type { GroupOption } from '../../../../components/GroupPicker';
import type { WeekOption } from '../../../../components/WeekPicker';
import type { WorkWeekId } from '@taftafgo/domain/types';

/** A weekday the driver can pick, as its button shows it. */
export interface DayOption {
  /** The date, as the server reads it (« 2026-12-18 »). */
  id: string;
  /** « lun » */
  weekdayLabel: string;
  /** « 18 » */
  dayNumber: string;
  /** « Vendredi 18 décembre », read out by a screen reader. */
  accessibilityLabel: string;
  /** Before today: shown greyed out, it cannot be picked. */
  isPast: boolean;
  isSelected: boolean;
}

/**
 * The split of a full car, in three parts so that the shares stand out:
 * « 8,00 € ÷ 4 = » « 2,00 € chacun » «, toi compris ».
 */
export interface SplitPreviewText {
  lead: string;
  emphasis: string;
  tail: string;
}

/** What useProposeTripViewModel hands to ProposeTripView: the form, its errors and the actions. */
export interface ProposeTripViewModel {
  /** The user already drives the day picked: the form changes or cancels that trip. */
  isEditing: boolean;
  /** The weeks to pick from, empty when only one is left. */
  weeks: WeekOption[];
  days: DayOption[];
  /**
   * Empty while the driver belongs to a single group: the trip goes to that group. The group of
   * a trip never changes: only that one shows while it is edited.
   */
  groups: GroupOption[];
  departureTime: string;
  returnTime: string;
  /** « Préviens Claire et Paul… » once the times of a trip with passengers change, else null. */
  timesNotice: string | null;
  seats: number;
  isFewerSeatsDisabled: boolean;
  isMoreSeatsDisabled: boolean;
  price: string;
  /** A passenger is aboard: they took their seat at this price. */
  isPriceLocked: boolean;
  /** The split if the car fills up; missing while the price is not a valid one. */
  preview?: SplitPreviewText;
  departureTimeError?: string;
  returnTimeError?: string;
  priceError?: string;
  /** Why the server refused the change, or why the trips of the week are missing. */
  submitError: string | null;
  /** The day, the group or the trips of the week are not known yet. */
  isSubmitDisabled: boolean;
  isSubmitting: boolean;
  /** What to know before cancelling the trip: whom to warn, or that nobody is aboard. */
  cancelWarning: string;
  isCancelling: boolean;
  onSelectWeek: (weekId: WorkWeekId) => void;
  onSelectDay: (dayId: string) => void;
  onSelectGroup: (groupId: string) => void;
  onChangeDepartureTime: (time: string) => void;
  onChangeReturnTime: (time: string) => void;
  onFewerSeats: () => void;
  onMoreSeats: () => void;
  onChangePrice: (price: string) => void;
  onSubmit: () => void;
  /** Cancels the trip for good: the screen asks for a confirmation first. */
  onCancelTrip: () => void;
}
