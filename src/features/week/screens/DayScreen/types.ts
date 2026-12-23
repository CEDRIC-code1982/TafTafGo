import type { ScreenState } from '../../../../types/screenState';
import type { TripSection } from '../../../today';
import type { WeekDataError } from '../../types';
import type { DayStatus } from '@taftafgo/domain/types';

/** What the modal of a day shows once loaded, ready to display. */
export interface DayContent {
  /** What was planned for the day, null when nothing was. */
  selectedStatus: DayStatus | null;
  /** Why the plan cannot change, shown in place of the three choices; null when it can. */
  lockedNote: string | null;
  /** The cars of the day, empty when nobody drives. */
  sections: TripSection[];
  /** False when the user already has a trip that day, or when it is over. */
  canPropose: boolean;
}

/** What useDayViewModel hands to DayView. */
export interface DayViewModel {
  /** « Lundi 14 décembre ». */
  dayLabel: string;
  state: ScreenState<DayContent, WeekDataError>;
  /** Why the last action failed, null when there is nothing to say. */
  actionError: string | null;
  /** True while a choice is being saved. */
  isSavingStatus: boolean;
  /** The trip whose action is under way, null when none is. */
  pendingTripId: string | null;
  onSelectStatus: (status: DayStatus) => void;
  onJoin: (tripId: string) => void;
  onLeave: (tripId: string) => void;
  onValidate: (tripId: string) => void;
}
