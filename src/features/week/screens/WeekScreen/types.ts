import type { ChipVariant } from '../../../../components/Chip';
import type { WeekOption } from '../../../../components/WeekPicker';
import type { ScreenState } from '../../../../types/screenState';
import type { WeekDataError } from '../../types';
import type { LocalDate, WorkWeekId } from '@taftafgo/domain/types';

export const DayActionKind = {
  /** Opens the form of a trip on that day. */
  PROPOSE: 'propose',
  /** Opens the day, to get in one of its cars. */
  CHOOSE: 'choose',
} as const;
export type DayActionKind = (typeof DayActionKind)[keyof typeof DayActionKind];

export interface DayAction {
  kind: DayActionKind;
  label: string;
  /** The label with its day: several rows can show the same button. */
  accessibilityLabel: string;
}

export interface DayChip {
  label: string;
  variant: ChipVariant;
}

/** What a day holds: a trip, else what was planned. */
export interface DayRowContent {
  title: string;
  detail: string | null;
  chip: DayChip | null;
  action: DayAction | null;
}

/** One working day of the week, ready to display. */
export interface DayRowItem extends DayRowContent {
  date: LocalDate;
  /** « lun ». */
  weekday: string;
  /** « 14 ». */
  dayNumber: string;
  /** The whole row in one sentence, for a screen reader. */
  accessibilityLabel: string;
  isToday: boolean;
  /** A day that is over still shows, but no longer opens. */
  isPast: boolean;
}

/** What useWeekViewModel hands to WeekView. */
export interface WeekViewModel {
  /** « Du 14 au 18 décembre », null until the day is known. */
  rangeLabel: string | null;
  weeks: WeekOption[];
  state: ScreenState<DayRowItem[], WeekDataError>;
  /** « Créer ma semaine type » the first time, « Modifier… » afterwards. */
  typicalWeekLabel: string;
  /** True only while a pull-to-refresh loads the week again. */
  isRefreshing: boolean;
  onRefresh: () => void;
  onSelectWeek: (weekId: WorkWeekId) => void;
}
