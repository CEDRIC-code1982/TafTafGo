import { err, errAsync, ok, okAsync } from 'neverthrow';

import { MONTH_TRIPS, NO_TRIPS, NOVEMBER, OCTOBER, owes } from './statementFixtures';
import type { PastMonth, SettlementRepository } from '../../src/settlement/types';
import { DomainErrorCode, Feature, type Clock, type Entitlements } from '../../src/shared/types';
import { createStatementService } from '../../src/statement/statementService';
import {
  StatementErrorCode,
  type StatementPublisher,
  type StatementRequest,
} from '../../src/statement/types';
import { groupId, localDate, money } from '../fixtures';

const GROUP_ID = groupId('group-1');

const PAST_MONTH: PastMonth = {
  month: NOVEMBER,
  balance: owes(534),
  tripCount: 4,
  transfers: [],
};

const REQUEST: StatementRequest = {
  groupId: GROUP_ID,
  month: NOVEMBER,
  employeeName: ' Léa   Martin ',
  employerName: 'Atelier  Durand',
  timeZone: 'Europe/Paris',
};

const createFixture = () => {
  const clock: jest.Mocked<Clock> = {
    today: jest.fn<ReturnType<Clock['today']>, Parameters<Clock['today']>>(() =>
      ok(localDate('2026-12-02')),
    ),
  };
  const entitlements: jest.Mocked<Entitlements> = {
    canUse: jest.fn<ReturnType<Entitlements['canUse']>, Parameters<Entitlements['canUse']>>(() =>
      okAsync(true),
    ),
  };
  const settlementRepository: jest.Mocked<SettlementRepository> = {
    listOpenMonths: jest.fn(),
    listClosedMonths: jest.fn(),
    listPastMonths: jest.fn<
      ReturnType<SettlementRepository['listPastMonths']>,
      Parameters<SettlementRepository['listPastMonths']>
    >(() => okAsync([PAST_MONTH])),
    getMonthTrips: jest.fn<
      ReturnType<SettlementRepository['getMonthTrips']>,
      Parameters<SettlementRepository['getMonthTrips']>
    >(() => okAsync(MONTH_TRIPS)),
    declarePayment: jest.fn(),
    cancelPayment: jest.fn(),
    confirmPayment: jest.fn(),
    refusePayment: jest.fn(),
  };
  const statementPublisher: jest.Mocked<StatementPublisher> = {
    publish: jest.fn<
      ReturnType<StatementPublisher['publish']>,
      Parameters<StatementPublisher['publish']>
    >(() => okAsync(undefined)),
    deleteStatements: jest.fn<
      ReturnType<StatementPublisher['deleteStatements']>,
      Parameters<StatementPublisher['deleteStatements']>
    >(() => okAsync(undefined)),
  };
  const service = createStatementService({
    clock,
    entitlements,
    settlementRepository,
    statementPublisher,
  });

  return { clock, entitlements, service, settlementRepository, statementPublisher };
};

describe('statementService.canCreateStatement', () => {
  it('accepts a closed month of a group the feature is open to', async () => {
    const { entitlements, service, settlementRepository } = createFixture();

    const result = await service.canCreateStatement(GROUP_ID, NOVEMBER);

    expect(result._unsafeUnwrap()).toBe(true);
    expect(entitlements.canUse).toHaveBeenCalledWith(
      { kind: 'group', groupId: GROUP_ID },
      Feature.EMPLOYER_STATEMENT,
    );
    expect(settlementRepository.listPastMonths).toHaveBeenCalledWith(GROUP_ID);
  });

  it('refuses a month that is not closed', async () => {
    const { service } = createFixture();

    const result = await service.canCreateStatement(GROUP_ID, OCTOBER);

    expect(result._unsafeUnwrap()).toBe(false);
  });

  it('refuses a group the feature is closed to, without reading its months', async () => {
    const { entitlements, service, settlementRepository } = createFixture();
    entitlements.canUse.mockReturnValue(okAsync(false));

    const result = await service.canCreateStatement(GROUP_ID, NOVEMBER);

    expect(result._unsafeUnwrap()).toBe(false);
    expect(settlementRepository.listPastMonths).not.toHaveBeenCalled();
  });

  it('passes on the error met while reading the months', async () => {
    const { service, settlementRepository } = createFixture();
    settlementRepository.listPastMonths.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );

    const result = await service.canCreateStatement(GROUP_ID, NOVEMBER);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
  });
});

describe('statementService.createStatement', () => {
  it('publishes the month read on the server, with clean names and the day on the phone', async () => {
    const { clock, service, settlementRepository, statementPublisher } = createFixture();

    const result = await service.createStatement(REQUEST);

    expect(result.isOk()).toBe(true);
    expect(settlementRepository.getMonthTrips).toHaveBeenCalledWith(GROUP_ID, NOVEMBER);
    expect(clock.today).toHaveBeenCalledWith('Europe/Paris');
    expect(statementPublisher.publish).toHaveBeenCalledTimes(1);
    expect(statementPublisher.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        month: NOVEMBER,
        employeeName: 'Léa Martin',
        employerName: 'Atelier Durand',
        createdOn: '2026-12-02',
        carpoolDayCount: 3,
        passengerCents: 534,
        driverCents: 884,
      }),
    );
  });

  it.each([{ employeeName: '  ' }, { employerName: '' }])(
    'refuses the empty name in %j before asking anything',
    async (names) => {
      const { entitlements, service, statementPublisher } = createFixture();

      const result = await service.createStatement({ ...REQUEST, ...names });

      expect(result._unsafeUnwrapErr()).toEqual({ code: StatementErrorCode.INVALID_NAME });
      expect(entitlements.canUse).not.toHaveBeenCalled();
      expect(statementPublisher.publish).not.toHaveBeenCalled();
    },
  );

  it('refuses a group the feature is closed to', async () => {
    const { entitlements, service, settlementRepository, statementPublisher } = createFixture();
    entitlements.canUse.mockReturnValue(okAsync(false));

    const result = await service.createStatement(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.FORBIDDEN });
    expect(settlementRepository.getMonthTrips).not.toHaveBeenCalled();
    expect(statementPublisher.publish).not.toHaveBeenCalled();
  });

  it('refuses a month that is not closed, without reading its trips', async () => {
    const { service, settlementRepository, statementPublisher } = createFixture();

    const result = await service.createStatement({ ...REQUEST, month: OCTOBER });

    expect(result._unsafeUnwrapErr()).toEqual({ code: StatementErrorCode.MONTH_NOT_CLOSED });
    expect(settlementRepository.getMonthTrips).not.toHaveBeenCalled();
    expect(statementPublisher.publish).not.toHaveBeenCalled();
  });

  it.each([
    ['without any trip', NO_TRIPS, StatementErrorCode.EMPTY_MONTH],
    [
      'whose trips do not add up',
      { ...MONTH_TRIPS, driverCents: money(885) },
      DomainErrorCode.UNEXPECTED,
    ],
  ])('publishes nothing for a month %s', async (_, monthTrips, code) => {
    const { service, settlementRepository, statementPublisher } = createFixture();
    settlementRepository.getMonthTrips.mockReturnValue(okAsync(monthTrips));

    const result = await service.createStatement(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ code });
    expect(statementPublisher.publish).not.toHaveBeenCalled();
  });

  it('passes on the error met while reading the trips', async () => {
    const { service, settlementRepository, statementPublisher } = createFixture();
    settlementRepository.getMonthTrips.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const result = await service.createStatement(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    expect(statementPublisher.publish).not.toHaveBeenCalled();
  });

  it('publishes nothing it cannot date', async () => {
    const { clock, service, statementPublisher } = createFixture();
    clock.today.mockReturnValue(err({ code: DomainErrorCode.UNEXPECTED }));

    const result = await service.createStatement(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    expect(statementPublisher.publish).not.toHaveBeenCalled();
  });

  it('passes on a phone that cannot share', async () => {
    const { service, statementPublisher } = createFixture();
    statementPublisher.publish.mockReturnValue(
      errAsync({ code: StatementErrorCode.SHARING_UNAVAILABLE }),
    );

    const result = await service.createStatement(REQUEST);

    expect(result._unsafeUnwrapErr()).toEqual({ code: StatementErrorCode.SHARING_UNAVAILABLE });
  });
});

describe('statementService.deleteStatements', () => {
  it('deletes the statements left on the phone and passes on a failure', async () => {
    const { service, statementPublisher } = createFixture();

    const deleted = await service.deleteStatements();
    statementPublisher.deleteStatements.mockReturnValue(
      errAsync({ code: DomainErrorCode.UNEXPECTED }),
    );
    const failed = await service.deleteStatements();

    expect(deleted.isOk()).toBe(true);
    expect(statementPublisher.deleteStatements).toHaveBeenCalledTimes(2);
    expect(failed._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });
});
