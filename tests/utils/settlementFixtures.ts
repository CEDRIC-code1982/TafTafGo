import { aMoney } from './tripFixtures';
import {
  BalanceDirection,
  monthOf,
  toGroupId,
  toLocalDate,
  toMemberId,
  toTransferId,
  TransferStatus,
  type ClosedMonth,
  type LocalMonth,
  type OpenMonth,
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
