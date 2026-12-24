import type { ChipVariant } from '../../../../components/Chip';

/**
 * What the signed-in user can do on a card: take a seat, give it up, change their own trip, say who
 * rode in it once it has left, correct what they said.
 */
export const TripAction = {
  JOIN: 'join',
  LEAVE: 'leave',
  EDIT: 'edit',
  VALIDATE: 'validate',
  CORRECT: 'correct',
  NONE: 'none',
} as const;
export type TripAction = (typeof TripAction)[keyof typeof TripAction];

/** A driver or passenger as a card shows them. */
export interface TripMember {
  id: string;
  initial: string;
  /** Full name, for assistive technologies. */
  name: string;
}

/** The cost line: plain text, then an emphasised part (the share) when there is one. */
export interface TripCost {
  text: string;
  emphasis?: string;
}

/** A trip, every label ready to display (design/components/TripCard.md). */
export interface TripCardItem {
  id: string;
  /** « Léa conduit » or « Tu conduis », in the past for a trip of another day. */
  title: string;
  times: string;
  driver: TripMember;
  /** The signed-in user drives or rides in this car: the card is ringed. */
  isMine: boolean;
  chip: { label: string; variant: ChipVariant } | null;
  passengers: TripMember[];
  freeSeatCount: number;
  /** « 1 place libre » or « Complet », null on a trip that is cancelled or has left. */
  seatsLabel: string | null;
  cost: TripCost;
  /** What happens next on a trip that has left: to validate, still provisional, to correct. */
  hint: string | null;
  action: TripAction;
  /** Says which car the action is for, since every card has the same button label. */
  actionLabel: string;
}
