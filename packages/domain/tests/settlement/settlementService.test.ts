import { errAsync, okAsync } from 'neverthrow';

import { createSettlementService } from '../../src/settlement/settlementService';
import {
  BalanceDirection,
  SettlementErrorCode,
  TransferStatus,
  type ClosedMonth,
  type MonthTrips,
  type OpenMonth,
  type PastMonth,
  type SettlementRepository,
  type Transfer,
} from '../../src/settlement/types';
import { monthOf } from '../../src/shared/localDate';
import { DomainErrorCode } from '../../src/shared/types';
import { groupId, localDate, memberId, money, transferId } from '../fixtures';

const TRANSFER_ID = transferId('transfer-1');

const OPEN_MONTH: OpenMonth = {
  groupId: groupId('group-1'),
  groupName: 'Bureau',
  month: monthOf(localDate('2026-12-01')),
  isCurrent: true,
  balance: { direction: BalanceDirection.OWES, amountCents: money(1240) },
  tripCount: 6,
  toValidateCount: 1,
};

const aTransfer = (id: string, isMine: boolean): Transfer => ({
  id: transferId(id),
  debtor: { memberId: memberId('member-1'), firstName: 'Paul', isMe: isMine },
  creditor: { memberId: memberId('member-2'), firstName: 'Léa', isMe: false },
  amountCents: money(800),
  status: TransferStatus.TO_PAY,
});

const CLOSED_MONTH: ClosedMonth = {
  groupId: groupId('group-1'),
  groupName: 'Bureau',
  month: monthOf(localDate('2026-11-01')),
  transfers: [aTransfer('theirs', false), aTransfer('mine', true)],
};

const PAST_MONTH: PastMonth = {
  month: CLOSED_MONTH.month,
  balance: { direction: BalanceDirection.OWES, amountCents: money(800) },
  tripCount: 3,
  transfers: CLOSED_MONTH.transfers,
};

const MONTH_TRIPS: MonthTrips = {
  balance: { direction: BalanceDirection.EVEN, amountCents: money(0) },
  passengerCents: money(0),
  passengerTripCount: 0,
  driverCents: money(0),
  driverTripCount: 0,
  trips: [],
};

const createFakeRepository = (): jest.Mocked<SettlementRepository> => ({
  listOpenMonths: jest.fn<
    ReturnType<SettlementRepository['listOpenMonths']>,
    Parameters<SettlementRepository['listOpenMonths']>
  >(() => okAsync([OPEN_MONTH])),
  listClosedMonths: jest.fn<
    ReturnType<SettlementRepository['listClosedMonths']>,
    Parameters<SettlementRepository['listClosedMonths']>
  >(() => okAsync([CLOSED_MONTH])),
  listPastMonths: jest.fn<
    ReturnType<SettlementRepository['listPastMonths']>,
    Parameters<SettlementRepository['listPastMonths']>
  >(() => okAsync([PAST_MONTH])),
  getMonthTrips: jest.fn<
    ReturnType<SettlementRepository['getMonthTrips']>,
    Parameters<SettlementRepository['getMonthTrips']>
  >(() => okAsync(MONTH_TRIPS)),
  declarePayment: jest.fn<
    ReturnType<SettlementRepository['declarePayment']>,
    Parameters<SettlementRepository['declarePayment']>
  >(() => okAsync(undefined)),
  cancelPayment: jest.fn<
    ReturnType<SettlementRepository['cancelPayment']>,
    Parameters<SettlementRepository['cancelPayment']>
  >(() => okAsync(undefined)),
  confirmPayment: jest.fn<
    ReturnType<SettlementRepository['confirmPayment']>,
    Parameters<SettlementRepository['confirmPayment']>
  >(() => okAsync(undefined)),
  refusePayment: jest.fn<
    ReturnType<SettlementRepository['refusePayment']>,
    Parameters<SettlementRepository['refusePayment']>
  >(() => okAsync(undefined)),
});

describe('settlementService', () => {
  it('gives the trips of a month of a group as the server computed them', async () => {
    const settlementRepository = createFakeRepository();
    const service = createSettlementService({ settlementRepository });

    const result = await service.getMonthTrips(OPEN_MONTH.groupId, OPEN_MONTH.month);

    expect(result._unsafeUnwrap()).toEqual(MONTH_TRIPS);
    expect(settlementRepository.getMonthTrips).toHaveBeenCalledWith(
      OPEN_MONTH.groupId,
      OPEN_MONTH.month,
    );
  });

  it('passes on the error met while reading the trips of a month', async () => {
    const settlementRepository = createFakeRepository();
    settlementRepository.getMonthTrips.mockReturnValue(
      errAsync({ code: DomainErrorCode.FORBIDDEN }),
    );
    const service = createSettlementService({ settlementRepository });

    const result = await service.getMonthTrips(OPEN_MONTH.groupId, OPEN_MONTH.month);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.FORBIDDEN });
  });

  it('lists the open months as the server computed them', async () => {
    const service = createSettlementService({ settlementRepository: createFakeRepository() });

    const result = await service.listOpenMonths();

    expect(result._unsafeUnwrap()).toEqual([OPEN_MONTH]);
  });

  it('lists the closed months with my transfers first', async () => {
    const service = createSettlementService({ settlementRepository: createFakeRepository() });

    const result = await service.listClosedMonths();

    expect(result._unsafeUnwrap()).toEqual([
      { ...CLOSED_MONTH, transfers: [aTransfer('mine', true), aTransfer('theirs', false)] },
    ]);
  });

  it('passes on the error of a list', async () => {
    const settlementRepository = createFakeRepository();
    settlementRepository.listClosedMonths.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    const service = createSettlementService({ settlementRepository });

    const result = await service.listClosedMonths();

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
  });

  it('lists the past months of a group with my transfers first', async () => {
    const settlementRepository = createFakeRepository();
    const service = createSettlementService({ settlementRepository });

    const result = await service.listPastMonths(CLOSED_MONTH.groupId);

    expect(settlementRepository.listPastMonths).toHaveBeenCalledWith(CLOSED_MONTH.groupId);
    expect(result._unsafeUnwrap()).toEqual([
      { ...PAST_MONTH, transfers: [aTransfer('mine', true), aTransfer('theirs', false)] },
    ]);
  });

  it('passes on the error met while reading the past months', async () => {
    const settlementRepository = createFakeRepository();
    settlementRepository.listPastMonths.mockReturnValue(
      errAsync({ code: DomainErrorCode.FORBIDDEN }),
    );
    const service = createSettlementService({ settlementRepository });

    const result = await service.listPastMonths(CLOSED_MONTH.groupId);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.FORBIDDEN });
  });

  it.each(['declarePayment', 'cancelPayment', 'confirmPayment', 'refusePayment'] as const)(
    '%s names the transfer and passes on a refusal',
    async (action) => {
      const settlementRepository = createFakeRepository();
      const service = createSettlementService({ settlementRepository });

      const accepted = await service[action](TRANSFER_ID);
      settlementRepository[action].mockReturnValue(
        errAsync({ code: SettlementErrorCode.TRANSFER_CONFIRMED }),
      );
      const refused = await service[action](TRANSFER_ID);

      expect(accepted.isOk()).toBe(true);
      expect(settlementRepository[action]).toHaveBeenCalledWith(TRANSFER_ID);
      expect(refused._unsafeUnwrapErr()).toEqual({
        code: SettlementErrorCode.TRANSFER_CONFIRMED,
      });
    },
  );
});
