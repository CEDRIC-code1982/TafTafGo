import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createSettlementRepository } from '@/services/data/settlement';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import {
  BalanceDirection,
  DomainErrorCode,
  SettlementErrorCode,
  toTransferId,
  TransferStatus,
} from '@taftafgo/domain/types';

const TRANSFER_ID = toTransferId('transfer-1')._unsafeUnwrap();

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
