import type { ScreenState } from '../../../../types/screenState';
import type { DayStatus, WeekError } from '@taftafgo/domain/types';

/** One day of the typical week, ready to display. */
export interface TypicalDayItem {
  /** 1 for Monday to 5 for Friday. */
  weekday: number;
  label: string;
  selectedStatus: DayStatus | null;
}

/** What useTypicalWeekViewModel hands to TypicalWeekView. */
export interface TypicalWeekViewModel {
  state: ScreenState<TypicalDayItem[], WeekError>;
  /** Why the typical week was not saved, null when there is nothing to say. */
  submitError: string | null;
  isSubmitDisabled: boolean;
  isSubmitting: boolean;
  /** Picks a choice for a day; picking it again clears the day. */
  onSelectStatus: (weekday: number, status: DayStatus) => void;
  onSubmit: () => void;
}
