import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { aMonth } from '../../../utils/settlementFixtures';
import { createSettlementRepository } from '@/services/data/settlement';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import {
  BalanceDirection,
  DomainErrorCode,
  SettlementErrorCode,
  toGroupId,
  toTransferId,
  TransferStatus,
} from '@taftafgo/domain/types';

const TRANSFER_ID = toTransferId('transfer-1')._unsafeUnwrap();
const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const DECEMBER = aMonth('2026-12-01');

const MONTH_TRIP_ROW = {
  trip_id: 'trip-1',
  date: '2026-12-17',
  is_driver: false,
  driver_first_name: 'Karim',
  passenger_first_names: ['Paul', null],
  price_cents: 800,
  participant_count: 3,
  net_cents: -267,
  concerned_month: null,
};

const MONTH_TRIPS_ROW = {
  net_cents: 266,
  passenger_cents: 267,
  passenger_trip_count: 1,
  driver_cents: 533,
  driver_trip_count: 1,
  trips: [MONTH_TRIP_ROW],
};

const OPEN_MONTH_ROW = {
  group_id: 'group-1',
  group_name: 'Bureau',
  month: '2026-12-01',
  is_current: true,
  net_cents: -1240,
  trip_count: 6,
  to_validate_count: 1,
};

const TRANSFER_ROW = {
  transfer_id: 'transfer-1',
  debtor: { member_id: 'member-1', first_name: 'Paul', is_me: true },
  creditor: { member_id: 'member-2', first_name: null, is_me: false },
  amount_cents: 800,
  status: 'DECLARED',
};

const CLOSED_MONTH_ROW = {
  group_id: 'group-1',
  group_name: 'Bureau',
  month: '2026-11-01',
  transfers: [TRANSFER_ROW],
};

const PAST_MONTH_ROW = {
  month: '2025-11-01',
  net_cents: -800,
  trip_count: 3,
  transfers: [TRANSFER_ROW],
};

const createRepository = (data: unknown) => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(okAsync(data));

  return { supabaseService, repository: createSettlementRepository({ supabaseService }) };
};

describe('settlementRepository', () => {
  it('reads the open months, the sign of the balance as a direction', async () => {
    const { supabaseService, repository } = createRepository([OPEN_MONTH_ROW]);

    const result = await repository.listOpenMonths();

    expect(supabaseService.callRpc.mock.calls[0]?.[0]).toBe('list_my_open_months');
    expect(result._unsafeUnwrap()).toEqual([
      {
        groupId: 'group-1',
        groupName: 'Bureau',
        month: '2026-12',
        isCurrent: true,
        balance: { direction: BalanceDirection.OWES, amountCents: 1240 },
        tripCount: 6,
        toValidateCount: 1,
      },
    ]);
  });

  it('reads the closed months with their transfers and a deleted account', async () => {
    const { supabaseService, repository } = createRepository([CLOSED_MONTH_ROW]);

    const result = await repository.listClosedMonths();

    expect(supabaseService.callRpc.mock.calls[0]?.[0]).toBe('list_my_closed_months');
    expect(result._unsafeUnwrap()).toEqual([
      {
        groupId: 'group-1',
        groupName: 'Bureau',
        month: '2026-11',
        transfers: [
          {
            id: 'transfer-1',
            debtor: { memberId: 'member-1', firstName: 'Paul', isMe: true },
            creditor: { memberId: 'member-2', firstName: null, isMe: false },
            amountCents: 800,
            status: TransferStatus.DECLARED,
          },
        ],
      },
    ]);
  });

  it.each([
    ['a month that is not a date', { ...OPEN_MONTH_ROW, month: 'décembre' }],
    ['a fraction of a cent', { ...OPEN_MONTH_ROW, net_cents: 12.5 }],
    ['a missing field', { group_id: 'group-1' }],
  ])('refuses open months with %s', async (_, row) => {
    const { repository } = createRepository([row]);

    const result = await repository.listOpenMonths();

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });

  it.each([
    ['an empty group id', { ...CLOSED_MONTH_ROW, group_id: '' }],
    [
      'a negative transfer',
      { ...CLOSED_MONTH_ROW, transfers: [{ ...TRANSFER_ROW, amount_cents: -800 }] },
    ],
    [
      'an unknown status',
      { ...CLOSED_MONTH_ROW, transfers: [{ ...TRANSFER_ROW, status: 'LOST' }] },
    ],
    [
      'a debtor without an id',
      {
        ...CLOSED_MONTH_ROW,
        transfers: [{ ...TRANSFER_ROW, debtor: { ...TRANSFER_ROW.debtor, member_id: '' } }],
      },
    ],
  ])('refuses closed months with %s', async (_, row) => {
    const { repository } = createRepository([row]);

    const result = await repository.listClosedMonths();

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });

  it('reads the past months of a group, with my balance and my trip count', async () => {
    const { supabaseService, repository } = createRepository([PAST_MONTH_ROW]);

    const result = await repository.listPastMonths(GROUP_ID);

    expect(supabaseService.callRpc).toHaveBeenCalledWith('list_closed_month_history', {
      p_group_id: 'group-1',
    });
    expect(result._unsafeUnwrap()).toEqual([
      {
        month: '2025-11',
        balance: { direction: BalanceDirection.OWES, amountCents: 800 },
        tripCount: 3,
        transfers: [
          {
            id: 'transfer-1',
            debtor: { memberId: 'member-1', firstName: 'Paul', isMe: true },
            creditor: { memberId: 'member-2', firstName: null, isMe: false },
            amountCents: 800,
            status: TransferStatus.DECLARED,
          },
        ],
      },
    ]);
  });

  it.each([
    ['a month that is not a date', { ...PAST_MONTH_ROW, month: 'novembre' }],
    ['a fraction of a cent', { ...PAST_MONTH_ROW, net_cents: 12.5 }],
    ['a missing trip count', { ...PAST_MONTH_ROW, trip_count: undefined }],
    [
      'a negative transfer',
      { ...PAST_MONTH_ROW, transfers: [{ ...TRANSFER_ROW, amount_cents: -800 }] },
    ],
  ])('refuses past months with %s', async (_, row) => {
    const { repository } = createRepository([PAST_MONTH_ROW, row]);

    const result = await repository.listPastMonths(GROUP_ID);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });

  it('reads my trips of a month of a group', async () => {
    const { supabaseService, repository } = createRepository([MONTH_TRIPS_ROW]);

    const result = await repository.getMonthTrips(GROUP_ID, DECEMBER);

    expect(supabaseService.callRpc).toHaveBeenCalledWith('get_my_month_trips', {
      p_group_id: 'group-1',
      p_month: '2026-12-01',
    });
    expect(result._unsafeUnwrap()).toEqual({
      balance: { direction: BalanceDirection.IS_OWED, amountCents: 266 },
      passengerCents: 267,
      passengerTripCount: 1,
      driverCents: 533,
      driverTripCount: 1,
      trips: [
        {
          tripId: 'trip-1',
          date: '2026-12-17',
          isDriver: false,
          driverFirstName: 'Karim',
          passengerFirstNames: ['Paul', null],
          priceCents: 800,
          participantCount: 3,
          balance: { direction: BalanceDirection.OWES, amountCents: 267 },
          concernedMonth: null,
        },
      ],
    });
  });

  it('keeps the month of a trip validated after its closing', async () => {
    const trip = { ...MONTH_TRIP_ROW, driver_first_name: null, concerned_month: '2026-11-01' };
    const { repository } = createRepository([{ ...MONTH_TRIPS_ROW, trips: [trip] }]);

    const result = await repository.getMonthTrips(GROUP_ID, DECEMBER);

    expect(result._unsafeUnwrap().trips).toMatchObject([
      { driverFirstName: null, concernedMonth: aMonth('2026-11-01') },
    ]);
  });

  it.each([
    ['no row', []],
    ['a total which is not whole cents', [{ ...MONTH_TRIPS_ROW, driver_cents: 1.5 }]],
    ['a trip without an id', [{ ...MONTH_TRIPS_ROW, trips: [{ ...MONTH_TRIP_ROW, trip_id: '' }] }]],
    [
      'an unreadable concerned month',
      [{ ...MONTH_TRIPS_ROW, trips: [{ ...MONTH_TRIP_ROW, concerned_month: 'november' }] }],
    ],
  ])('refuses the trips of a month with %s', async (_, rows) => {
    const { repository } = createRepository(rows);

    const result = await repository.getMonthTrips(GROUP_ID, DECEMBER);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });

  it.each([
    ['declarePayment', 'declare_payment'],
    ['cancelPayment', 'cancel_payment'],
    ['confirmPayment', 'confirm_payment'],
    ['refusePayment', 'refuse_payment'],
  ] as const)('%s calls %s with the transfer', async (action, rpcName) => {
    const { supabaseService, repository } = createRepository(null);

    const result = await repository[action](TRANSFER_ID);

    expect(supabaseService.callRpc).toHaveBeenCalledWith(rpcName, { p_transfer_id: TRANSFER_ID });
    expect(result._unsafeUnwrap()).toBeUndefined();
  });

  it.each([
    ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
    ['NOT_MEMBER', DomainErrorCode.FORBIDDEN],
    ['TRANSFER_NOT_FOUND', DomainErrorCode.NOT_FOUND],
    ['TRANSFER_CONFIRMED', SettlementErrorCode.TRANSFER_CONFIRMED],
    ['SOMETHING_ELSE', DomainErrorCode.UNEXPECTED],
  ])('translates the server error %s', async (message, code) => {
    const { supabaseService, repository } = createRepository(null);
    supabaseService.callRpc.mockReturnValue(
      errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message }),
    );

    const result = await repository.refusePayment(TRANSFER_ID);

    expect(result._unsafeUnwrapErr()).toEqual({ code });
  });
});
