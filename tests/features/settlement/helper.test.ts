import { aTransfer, KARIM, LEA, ME } from '../../utils/settlementFixtures';
import { countSettledTransfers, toReadOnlyTransferItem } from '@/features/settlement/helper';
import { TransferTone } from '@/features/settlement/types';
import { FR } from '@/locales';
import { TransferStatus } from '@taftafgo/domain/types';

describe('countSettledTransfers', () => {
  it('counts the confirmed transfers only: a declared one is not settled yet', () => {
    const transfers = [
      aTransfer('transfer-1', { status: TransferStatus.CONFIRMED }),
      aTransfer('transfer-2', { status: TransferStatus.DECLARED }),
      aTransfer('transfer-3', { status: TransferStatus.TO_PAY }),
    ];

    expect(countSettledTransfers(transfers)).toBe(1);
    expect(countSettledTransfers([])).toBe(0);
  });
});

describe('toReadOnlyTransferItem', () => {
  it('keeps the status of a payment to make, without the button to declare it', () => {
    expect(toReadOnlyTransferItem(aTransfer('transfer-1'))).toMatchObject({
      status: FR.balances.toPay,
      tone: TransferTone.DUE,
      hint: null,
      error: null,
      actions: [],
    });
  });

  it('does not ask to check an account where nothing can be confirmed', () => {
    const declaredToMe = aTransfer('transfer-1', {
      debtor: KARIM,
      creditor: ME,
      status: TransferStatus.DECLARED,
    });

    expect(toReadOnlyTransferItem(declaredToMe)).toMatchObject({
      status: FR.balances.declaredToMe('Karim'),
      hint: null,
      actions: [],
    });
  });

  it('says « Clos » of a transfer whose other side deleted their account', () => {
    const closed = aTransfer('transfer-1', {
      creditor: { ...LEA, firstName: null },
      status: TransferStatus.CONFIRMED,
    });

    expect(toReadOnlyTransferItem(closed)).toMatchObject({
      status: FR.balances.closed,
      creditor: { name: FR.today.formerMember, isMe: false },
      actions: [],
    });
  });
});
