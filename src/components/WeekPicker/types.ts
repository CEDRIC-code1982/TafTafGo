import type { WorkWeekId } from '@taftafgo/domain/types';

/** A week the user can pick, ready to display. */
export interface WeekOption {
  id: WorkWeekId;
  /** « Cette semaine » or « Semaine prochaine ». */
  label: string;
  isSelected: boolean;
}
