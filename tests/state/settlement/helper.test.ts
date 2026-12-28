import {
  aClosedMonth,
  aMonth,
  aParty,
  aTransfer,
  KARIM,
  LEA,
  ME,
} from '../../utils/settlementFixtures';
import { countPaymentsToHandle, hasPaymentToMake } from '@/state/settlement/helper';
import { TransferStatus } from '@taftafgo/domain/types';

const RECEIVED = { debtor: LEA, creditor: ME };

describe('countPaymentsToHandle', () => {
  it('counts nothing without a closed month', () => {
    expect(countPaymentsToHandle([])).toBe(0);
  });

  it('counts the transfers to pay and those to confirm, over every month', () => {
    const months = [
      aClosedMonth({ transfers: [aTransfer('to-pay')] }),
      aClosedMonth({
        month: aMonth('2026-10-01'),
        transfers: [aTransfer('to-confirm', { ...RECEIVED, status: TransferStatus.DECLARED })],
      }),
    ];

    expect(countPaymentsToHandle(months)).toBe(2);
  });

  it('counts the transfer a deleted account owes, which only its creditor can close', () => {
    const transfers = [aTransfer('to-close', { debtor: aParty('gone', null), creditor: ME })];

    expect(countPaymentsToHandle([aClosedMonth({ transfers })])).toBe(1);
  });

  it('leaves out the transfers that wait for the other person', () => {
    const transfers = [
      aTransfer('declared', { status: TransferStatus.DECLARED }),
      aTransfer('not-paid-yet', RECEIVED),
    ];

    expect(countPaymentsToHandle([aClosedMonth({ transfers })])).toBe(0);
  });

  it('leaves out the confirmed transfers and those of other people', () => {
    const transfers = [
      aTransfer('paid', { status: TransferStatus.CONFIRMED }),
      aTransfer('received', { ...RECEIVED, status: TransferStatus.CONFIRMED }),
      aTransfer('others-to-pay', { debtor: KARIM }),
      aTransfer('others-declared', { debtor: KARIM, status: TransferStatus.DECLARED }),
    ];

    expect(countPaymentsToHandle([aClosedMonth({ transfers })])).toBe(0);
  });
});

describe('hasPaymentToMake', () => {
  it('is true as soon as the user owes one transfer', () => {
    const months = [aClosedMonth(), aClosedMonth({ transfers: [aTransfer('to-pay')] })];

    expect(hasPaymentToMake(months)).toBe(true);
  });

  it('is false when the user has nothing to pay, even with a payment to confirm', () => {
    const transfers = [
      aTransfer('declared', { status: TransferStatus.DECLARED }),
      aTransfer('to-confirm', { ...RECEIVED, status: TransferStatus.DECLARED }),
      aTransfer('others-to-pay', { debtor: KARIM }),
    ];

    expect(hasPaymentToMake([])).toBe(false);
    expect(hasPaymentToMake([aClosedMonth({ transfers })])).toBe(false);
  });
});
