import { aLocalDate } from '../../../../utils/fakeServices';
import {
  aClosedMonth,
  aMonth,
  anOpenMonth,
  aParty,
  aTransfer,
  KARIM,
  LEA,
  ME,
} from '../../../../utils/settlementFixtures';
import { aMoney } from '../../../../utils/tripFixtures';
import { toBalancesContent } from '@/features/settlement/screens/BalancesScreen/helper';
import { TransferTone, type PaymentProgress } from '@/features/settlement/types';
import { FR } from '@/locales';
import { PaymentAction } from '@/state';
import {
  BalanceDirection,
  DomainErrorCode,
  SettlementErrorCode,
  TransferStatus,
  type OpenMonth,
  type SettlementError,
  type Transfer,
} from '@taftafgo/domain/types';

const TODAY = aLocalDate('2026-12-18');

const toOpenMonthItem = (overrides: Partial<OpenMonth>, today = TODAY) =>
  toBalancesContent([anOpenMonth(overrides)], [], null, today).openMonths[0];

const toTransferItem = (overrides: Partial<Transfer>, progress: PaymentProgress | null = null) =>
  toBalancesContent(
    [],
    [aClosedMonth({ transfers: [aTransfer('transfer-1', overrides)] })],
    progress,
    TODAY,
  ).closedMonths[0]?.transfers[0];

const listActions = (overrides: Partial<Transfer>) =>
  toTransferItem(overrides)?.actions.map((item) => item.action);

describe('toBalancesContent', () => {
  describe('the open months', () => {
    it('tells what the user would owe if the current month closed today', () => {
      expect(toOpenMonthItem({})).toEqual({
        id: '2026-12',
        groupId: anOpenMonth().groupId,
        tripsLabel: FR.balances.seeTrips('de décembre'),
        title: FR.balances.currentMonth('Décembre'),
        intro: FR.balances.owes,
        amount: '5,34\u00a0€',
        details: FR.balances.frozenOn(FR.balances.tripCount(2), '1er janvier'),
        pendingTrips: null,
      });
    });

    it('tells what the user would be owed', () => {
      const balance = { direction: BalanceDirection.IS_OWED, amountCents: aMoney(1601) };

      expect(toOpenMonthItem({ balance })).toMatchObject({
        intro: FR.balances.isOwed,
        amount: '16,01\u00a0€',
      });
    });

    it('tells that nobody owes anything, before the first trip', () => {
      const balance = { direction: BalanceDirection.EVEN, amountCents: aMoney(0) };

      expect(toOpenMonthItem({ balance, tripCount: 0 })).toMatchObject({
        intro: FR.balances.even,
        amount: '0,00\u00a0€',
        details: FR.balances.frozenOn(FR.balances.noTrip, '1er janvier'),
        tripsLabel: null,
      });
    });

    it('counts the trips left to validate', () => {
      expect(toOpenMonthItem({ toValidateCount: 3 })?.pendingTrips).toBe(FR.balances.toValidate(3));
    });

    it('announces the closing of a month which is over', () => {
      expect(toOpenMonthItem({ month: aMonth('2026-11-01'), isCurrent: false })).toMatchObject({
        title: FR.balances.monthToClose('Novembre'),
        details: FR.balances.frozenSoon(FR.balances.tripCount(2)),
      });
    });
  });

  describe('the closed months', () => {
    const confirmed = aTransfer('transfer-1', { status: TransferStatus.CONFIRMED });
    const toPay = aTransfer('transfer-2');

    it('counts the settled transfers of a month left to settle', () => {
      const content = toBalancesContent(
        [],
        [aClosedMonth({ transfers: [confirmed, toPay] })],
        null,
        TODAY,
      );

      expect(content.closedMonths[0]).toMatchObject({
        id: '2026-11',
        title: FR.balances.toSettle('novembre'),
        progress: FR.balances.settledCount(1, 2),
      });
    });

    it('is settled once every transfer is confirmed', () => {
      const months = [aClosedMonth({ transfers: [confirmed] })];

      const content = toBalancesContent([], months, null, TODAY);

      expect(content.closedMonths[0]).toMatchObject({
        title: FR.balances.settled('novembre'),
        progress: FR.balances.settledCount(1, 1),
      });
    });

    it('has no progress to show without any transfer', () => {
      const content = toBalancesContent([], [aClosedMonth()], null, TODAY);

      expect(content.closedMonths[0]).toEqual({
        id: '2026-11',
        groupId: aClosedMonth().groupId,
        title: 'Novembre',
        progress: null,
        transfers: [],
        tripsLabel: FR.balances.seeTrips('de novembre'),
      });
    });

    it('names the year of a month of another year, which would pass for a recent one', () => {
      const inJanuary = aLocalDate('2027-01-04');
      const settled = [aClosedMonth({ transfers: [confirmed] })];

      expect(toBalancesContent([], settled, null, inJanuary).closedMonths[0]).toMatchObject({
        title: FR.balances.settled('novembre 2026'),
        tripsLabel: FR.balances.seeTrips('de novembre 2026'),
      });
      expect(toBalancesContent([], [aClosedMonth()], null, inJanuary).closedMonths[0]?.title).toBe(
        'Novembre 2026',
      );
      expect(toOpenMonthItem({ isCurrent: false }, inJanuary)?.title).toBe(
        FR.balances.monthToClose('Décembre 2026'),
      );
    });
  });

  describe('a transfer', () => {
    it('names the user, the other member and the amount', () => {
      expect(toTransferItem({})).toMatchObject({
        debtor: { name: FR.group.me, isMe: true },
        creditor: { name: 'Léa', isMe: false },
        amount: '8,01\u00a0€',
        accessibilityLabel: FR.balances.transferLabel(FR.group.me, 'Léa', '8,01\u00a0€'),
      });
    });

    it('still names a member whose account is deleted', () => {
      expect(toTransferItem({ creditor: aParty('gone', null) })?.creditor.name).toBe(
        FR.today.formerMember,
      );
    });

    it('lets the debtor close alone what they owe to a deleted account', () => {
      const transfer = toTransferItem({ creditor: aParty('gone', null) });

      expect(transfer).toMatchObject({
        status: FR.balances.accountDeleted,
        tone: TransferTone.DUE,
        hint: null,
        isToCloseAlone: true,
      });
      expect(transfer?.actions).toEqual([
        expect.objectContaining({ action: PaymentAction.DECLARE, label: FR.balances.close }),
      ]);
    });

    it.each([TransferStatus.TO_PAY, TransferStatus.DECLARED])(
      'lets the creditor close alone what a deleted account owes (%s)',
      (status) => {
        const transfer = toTransferItem({ debtor: aParty('gone', null), creditor: ME, status });

        expect(transfer).toMatchObject({
          status: FR.balances.accountDeleted,
          tone: TransferTone.DUE,
          hint: null,
          isToCloseAlone: true,
        });
        expect(transfer?.actions).toEqual([
          expect.objectContaining({ action: PaymentAction.CONFIRM, label: FR.balances.close }),
        ]);
      },
    );

    it('has nothing left to close once settled with a deleted account', () => {
      expect(
        toTransferItem({
          debtor: aParty('gone', null),
          creditor: ME,
          status: TransferStatus.CONFIRMED,
        }),
      ).toMatchObject({ status: FR.balances.closed, isToCloseAlone: false, actions: [] });
    });

    it('waits for nobody when a payment was declared to a deleted account', () => {
      expect(
        toTransferItem({
          debtor: LEA,
          creditor: aParty('gone', null),
          status: TransferStatus.DECLARED,
        }),
      ).toMatchObject({ status: FR.balances.closingSoon, actions: [] });
    });

    it('leaves to the other member their transfer with a deleted account', () => {
      expect(toTransferItem({ debtor: LEA, creditor: aParty('gone', null) })).toMatchObject({
        isToCloseAlone: false,
        actions: [],
      });
    });

    it('lets the debtor declare the payment', () => {
      expect(toTransferItem({})).toMatchObject({
        status: FR.balances.toPay,
        tone: TransferTone.DUE,
      });
      expect(listActions({})).toEqual([PaymentAction.DECLARE]);
    });

    it('lets the debtor cancel a declaration which waits for the creditor', () => {
      const overrides = { status: TransferStatus.DECLARED };

      expect(toTransferItem(overrides)).toMatchObject({
        status: FR.balances.waitingForCreditor('Léa'),
        tone: TransferTone.WAITING,
      });
      expect(listActions(overrides)).toEqual([PaymentAction.CANCEL]);
    });

    it('lets the creditor confirm a payment nobody declared', () => {
      const overrides = { debtor: LEA, creditor: ME };

      expect(toTransferItem(overrides)).toMatchObject({
        status: FR.balances.notPaidYet,
        tone: TransferTone.WAITING,
        hint: null,
      });
      expect(listActions(overrides)).toEqual([PaymentAction.CONFIRM]);
    });

    it('asks the creditor to check a declared payment', () => {
      const overrides = { debtor: LEA, creditor: ME, status: TransferStatus.DECLARED };

      expect(toTransferItem(overrides)).toMatchObject({
        status: FR.balances.declaredToMe('Léa'),
        tone: TransferTone.DUE,
        hint: FR.balances.checkAccount,
      });
      expect(listActions(overrides)).toEqual([PaymentAction.CONFIRM, PaymentAction.REFUSE]);
    });

    it.each([
      { status: TransferStatus.TO_PAY, label: FR.balances.notPaidYet },
      { status: TransferStatus.DECLARED, label: FR.balances.waitingForCreditor('Karim') },
    ])('only shows the transfer of two other members ($status)', ({ status, label }) => {
      const overrides = { debtor: LEA, creditor: KARIM, status };

      expect(toTransferItem(overrides)).toMatchObject({
        status: label,
        tone: TransferTone.WAITING,
      });
      expect(listActions(overrides)).toEqual([]);
    });

    it('leaves nothing to answer once confirmed', () => {
      const overrides = { status: TransferStatus.CONFIRMED };

      expect(toTransferItem(overrides)).toMatchObject({
        status: FR.balances.confirmed,
        tone: TransferTone.CONFIRMED,
      });
      expect(listActions(overrides)).toEqual([]);
    });
  });

  describe('the answer of the user', () => {
    const declared = { debtor: LEA, creditor: ME, status: TransferStatus.DECLARED };
    const { id } = aTransfer('transfer-1');

    const aFailure = (error: SettlementError): PaymentProgress => ({
      update: { transferId: id, action: PaymentAction.DECLARE },
      isPending: false,
      error,
    });

    it('spins the pressed button and blocks every other one while it is saved', () => {
      const progress: PaymentProgress = {
        update: { transferId: id, action: PaymentAction.CONFIRM },
        isPending: true,
        error: null,
      };
      const months = [
        aClosedMonth({ transfers: [aTransfer('transfer-1', declared), aTransfer('transfer-2')] }),
      ];

      const content = toBalancesContent([], months, progress, TODAY);
      const transfers = content.closedMonths[0]?.transfers ?? [];

      expect(transfers.flatMap((transfer) => transfer.actions)).toMatchObject([
        { action: PaymentAction.CONFIRM, isLoading: true, isDisabled: false },
        { action: PaymentAction.REFUSE, isLoading: false, isDisabled: true },
        { action: PaymentAction.DECLARE, isLoading: false, isDisabled: true },
      ]);
    });

    it.each([
      { code: DomainErrorCode.OFFLINE, message: FR.balances.offline },
      { code: DomainErrorCode.NOT_FOUND, message: FR.balances.notFound },
      { code: DomainErrorCode.UNEXPECTED, message: FR.balances.unexpected },
      { code: SettlementErrorCode.TRANSFER_CONFIRMED, message: FR.balances.alreadyConfirmed },
    ])('explains why it was not saved ($code)', ({ code, message }) => {
      const item = toTransferItem({}, aFailure({ code }));

      expect(item?.error).toBe(message);
      expect(item?.actions).toMatchObject([{ isLoading: false, isDisabled: false }]);
    });

    it('shows the failure on the transfer concerned only', () => {
      const months = [aClosedMonth({ transfers: [aTransfer('transfer-2')] })];

      const failure = aFailure({ code: DomainErrorCode.OFFLINE });
      const content = toBalancesContent([], months, failure, TODAY);

      expect(content.closedMonths[0]?.transfers[0]?.error).toBeNull();
    });
  });
});
