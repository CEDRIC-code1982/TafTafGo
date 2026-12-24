import type { LocalDate } from '@taftafgo/domain/types';

/** What a driver just did with their trip. */
export const TripChangeKind = {
  PROPOSED: 'proposed',
  UPDATED: 'updated',
  CANCELLED: 'cancelled',
  VALIDATED: 'validated',
  CORRECTED: 'corrected',
} as const;
export type TripChangeKind = (typeof TripChangeKind)[keyof typeof TripChangeKind];

/** A change the form of a trip hands back to the day, which confirms it. */
export interface TripChange {
  kind: TripChangeKind;
  /** The day of the trip. */
  date: LocalDate;
}
