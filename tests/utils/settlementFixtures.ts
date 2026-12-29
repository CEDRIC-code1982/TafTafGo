import { aMoney } from './tripFixtures';
import {
  BalanceDirection,
  monthOf,
  toGroupId,
  toLocalDate,
  toMemberId,
  toTransferId,
  toTripId,
  TransferStatus,
  type ClosedMonth,
  type LocalMonth,
  type MonthTrip,
  type MonthTrips,
  type OpenMonth,
  type PastMonth,
  type Transfer,
  type TransferParty,
} from '@taftafgo/domain/types';

/** A month for tests, from any of its days. */
export const aMonth = (day: string): LocalMonth => monthOf(toLocalDate(day)._unsafeUnwrap());

/** One side of a transfer for tests, someone else unless isMe is given. */
export const aParty = (id: string, firstName: string | null, isMe = false): TransferParty => ({
  memberId: toMemberId(id)._unsafeUnwrap(),
  firstName,
  isMe,
});

/** The signed-in user as one side of a transfer. */
export const ME = aParty('cedric', 'Cédric', true);
export const LEA = aParty('lea', 'Léa');
export const KARIM = aParty('karim', 'Karim');

/** The 8.01 EUR that the user has to pay to Léa, which a test overrides field by field. */
export const aTransfer = (id: string, overrides: Partial<Transfer> = {}): Transfer => ({
  id: toTransferId(id)._unsafeUnwrap(),
  debtor: ME,
  creditor: LEA,
  amountCents: aMoney(801),
  status: TransferStatus.TO_PAY,
  ...overrides,
});

/** November 2026, closed without any transfer, which a test overrides field by field. */
export const aClosedMonth = (overrides: Partial<ClosedMonth> = {}): ClosedMonth => ({
  groupId: toGroupId('group-1')._unsafeUnwrap(),
  groupName: 'Les Lève-tôt',
  month: aMonth('2026-11-01'),
  transfers: [],
  ...overrides,
});

/** November 2026 in the history: the user owed 8.01 EUR after three trips, without any transfer. */
export const aPastMonth = (overrides: Partial<PastMonth> = {}): PastMonth => ({
  month: aMonth('2026-11-01'),
  balance: { direction: BalanceDirection.OWES, amountCents: aMoney(801) },
  tripCount: 3,
  transfers: [],
  ...overrides,
});

/** December 2026, the current month: the user owes 5.34 EUR after two trips. */
export const anOpenMonth = (overrides: Partial<OpenMonth> = {}): OpenMonth => ({
  groupId: toGroupId('group-1')._unsafeUnwrap(),
  groupName: 'Les Lève-tôt',
  month: aMonth('2026-12-01'),
  isCurrent: true,
  balance: { direction: BalanceDirection.OWES, amountCents: aMoney(534) },
  tripCount: 2,
  toValidateCount: 0,
  ...overrides,
});

/** A trip at 8.00 EUR for three in Karim's car, where the user owes 2.67 EUR. */
export const aMonthTrip = (id: string, overrides: Partial<MonthTrip> = {}): MonthTrip => ({
  tripId: toTripId(id)._unsafeUnwrap(),
  date: toLocalDate('2026-12-17')._unsafeUnwrap(),
  isDriver: false,
  driverFirstName: 'Karim',
  passengerFirstNames: ['Cédric', 'Léa'],
  priceCents: aMoney(800),
  participantCount: 3,
  balance: { direction: BalanceDirection.OWES, amountCents: aMoney(267) },
  concernedMonth: null,
  ...overrides,
});

/** The two trips behind the balance of anOpenMonth, which a test overrides field by field. */
export const aMonthTrips = (overrides: Partial<MonthTrips> = {}): MonthTrips => ({
  balance: { direction: BalanceDirection.OWES, amountCents: aMoney(534) },
  passengerCents: aMoney(534),
  passengerTripCount: 2,
  driverCents: aMoney(0),
  driverTripCount: 0,
  trips: [
    aMonthTrip('trip-2'),
    aMonthTrip('trip-1', { date: toLocalDate('2026-12-16')._unsafeUnwrap() }),
  ],
  ...overrides,
});
