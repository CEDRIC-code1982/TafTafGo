import {
  aClosedMonth,
  aMonth,
  aParty,
  aTransfer,
  KARIM,
  LEA,
  ME,
} from '../../utils/settlementFixtures';
import { countPaymentsToHandle } from '@/state/settlement/helper';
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
