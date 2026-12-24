import { sortMyTransfersFirst, toMonthBalance } from '../../src/settlement/helper';
import { BalanceDirection, TransferStatus, type Transfer } from '../../src/settlement/types';
import { DomainErrorCode } from '../../src/shared/types';
import { memberId, money, transferId } from '../fixtures';

const ME = 'me';

const aTransfer = (id: string, debtor: string, creditor: string): Transfer => ({
  id: transferId(id),
  debtor: { memberId: memberId(debtor), firstName: debtor, isMe: debtor === ME },
  creditor: { memberId: memberId(creditor), firstName: creditor, isMe: creditor === ME },
  amountCents: money(500),
  status: TransferStatus.TO_PAY,
});

describe('toMonthBalance', () => {
  it.each([
    [-1240, BalanceDirection.OWES, 1240],
    [1240, BalanceDirection.IS_OWED, 1240],
    [0, BalanceDirection.EVEN, 0],
  ])('reads %p cents as %p', (netCents, direction, amountCents) => {
    expect(toMonthBalance(netCents)._unsafeUnwrap()).toEqual({ direction, amountCents });
  });

  it('refuses a fraction of a cent', () => {
    expect(toMonthBalance(-12.5)._unsafeUnwrapErr()).toEqual({
      code: DomainErrorCode.INVALID_INPUT,
    });
  });
});

describe('sortMyTransfersFirst', () => {
  it('puts what I pay and receive first, keeping the given order otherwise', () => {
    const transfers = [
      aTransfer('t1', 'paul', 'lea'),
      aTransfer('t2', 'paul', ME),
      aTransfer('t3', 'nora', 'lea'),
      aTransfer('t4', ME, 'lea'),
    ];

    const sortedIds = sortMyTransfersFirst(transfers).map((transfer) => transfer.id);

    expect(sortedIds).toEqual(['t2', 't4', 't1', 't3']);
  });

  it('keeps an empty list empty', () => {
    expect(sortMyTransfersFirst([])).toEqual([]);
  });
});
