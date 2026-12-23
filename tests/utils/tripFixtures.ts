import {
  toGroupId,
  toLocalDate,
  toMemberId,
  toMoney,
  toTripId,
  type Money,
  type TripOverview,
  type TripParticipant,
} from '@taftafgo/domain/types';

/** A sum of cents for tests, from a value known to be valid. */
export const aMoney = (cents: number): Money => toMoney(cents)._unsafeUnwrap();

/** A trip participant for tests, someone else unless isMe is given. */
export const aParticipant = (
  id: string,
  firstName: string | null,
  isMe = false,
): TripParticipant => ({
  memberId: toMemberId(id)._unsafeUnwrap(),
  firstName,
  isMe,
});

/**
 * Léa's trip of 18 December for tests, 8.00 EUR with three seats and nobody aboard yet, which
 * a test overrides field by field.
 */
export const aTripOverview = (overrides: Partial<TripOverview> = {}): TripOverview => ({
  id: toTripId('trip-1')._unsafeUnwrap(),
  groupId: toGroupId('group-1')._unsafeUnwrap(),
  groupName: 'Les Lève-tôt',
  date: toLocalDate('2026-12-18')._unsafeUnwrap(),
  departureTime: '08:05',
  returnTime: '17:45',
  priceCents: aMoney(800),
  seats: 3,
  driver: aParticipant('lea', 'Léa'),
  passengers: [],
  absentees: [],
  departsAt: '2026-12-18T07:05:00+00:00',
  validation: null,
  isCancelled: false,
  freeSeats: 3,
  split: null,
  isMeAboard: false,
  ...overrides,
});
