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

/** A group the trip can be offered to, when the driver belongs to several. */
export interface GroupOption {
  id: string;
  name: string;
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
  days: DayOption[];
  /** Empty while the driver belongs to a single group: the trip goes to that group. */
  groups: GroupOption[];
  departureTime: string;
  returnTime: string;
  seats: number;
  isFewerSeatsDisabled: boolean;
  isMoreSeatsDisabled: boolean;
  price: string;
  /** The split if the car fills up; missing while the price is not a valid one. */
  preview?: SplitPreviewText;
  departureTimeError?: string;
  returnTimeError?: string;
  priceError?: string;
  /** Why the server refused the trip; shown in a banner above the button. */
  submitError: string | null;
  /** The day or the group is not known yet. */
  isSubmitDisabled: boolean;
  isSubmitting: boolean;
  onSelectDay: (dayId: string) => void;
  onSelectGroup: (groupId: string) => void;
  onChangeDepartureTime: (time: string) => void;
  onChangeReturnTime: (time: string) => void;
  onFewerSeats: () => void;
  onMoreSeats: () => void;
  onChangePrice: (price: string) => void;
  onSubmit: () => void;
}
