import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createAccountRepository } from '@/services/data/account';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import { BalanceDirection, DomainErrorCode } from '@taftafgo/domain/types';

const ROW = {
  group_id: 'group-1',
  group_name: 'Bureau',
  upcoming_trip_count: 2,
  freed_seat_count: 1,
  past_trip_count: 3,
  open_balance_cents: -1250,
  owed_cents: 400,
  due_cents: 267,
  successor_id: 'member-2',
  successor_first_name: 'Marc',
  is_group_erased: false,
};

const createRepositoryAnswering = (data: unknown) => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(okAsync(data));

  return { supabaseService, accountRepository: createAccountRepository({ supabaseService }) };
};

describe('accountRepository', () => {
  describe('previewDeletion', () => {
    it('calls preview_account_deletion and maps each group', async () => {
      const { supabaseService, accountRepository } = createRepositoryAnswering([ROW]);

      const result = await accountRepository.previewDeletion();

      expect(supabaseService.callRpc).toHaveBeenCalledWith('preview_account_deletion', {});
      expect(result._unsafeUnwrap()).toEqual([
        {
          groupId: 'group-1',
          groupName: 'Bureau',
          upcomingTripCount: 2,
          freedSeatCount: 1,
          pastTripCount: 3,
          openBalance: { direction: BalanceDirection.OWES, amountCents: 1250 },
          owedCents: 400,
          dueCents: 267,
          successor: { memberId: 'member-2', firstName: 'Marc' },
          isGroupErased: false,
        },
      ]);
    });

    it('maps a group without a successor', async () => {
      const { accountRepository } = createRepositoryAnswering([
        { ...ROW, successor_id: null, successor_first_name: null, is_group_erased: true },
      ]);

      const result = await accountRepository.previewDeletion();

      expect(result._unsafeUnwrap()[0]).toMatchObject({ successor: null, isGroupErased: true });
    });

    it('gives an empty list to an account without a group', async () => {
      const { accountRepository } = createRepositoryAnswering([]);

      const result = await accountRepository.previewDeletion();

      expect(result._unsafeUnwrap()).toEqual([]);
    });

    it.each([
      ['a negative amount to pay', [{ ...ROW, owed_cents: -1 }]],
      ['a balance that is not whole cents', [{ ...ROW, open_balance_cents: 1.5 }]],
      ['an empty group id', [{ ...ROW, group_id: '' }]],
      ['an empty successor id', [ROW, { ...ROW, successor_id: '' }]],
      ['no erasing answer', [{ ...ROW, is_group_erased: null }]],
      ['no list', null],
    ])('reads an answer with %s as unexpected', async (_label, data) => {
      const { accountRepository } = createRepositoryAnswering(data);

      const result = await accountRepository.previewDeletion();

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('deleteMine', () => {
    it('calls delete_my_account', async () => {
      const { supabaseService, accountRepository } = createRepositoryAnswering(null);

      const result = await accountRepository.deleteMine();

      expect(supabaseService.callRpc).toHaveBeenCalledWith('delete_my_account', {});
      expect(result.isOk()).toBe(true);
    });

    it('says the network is missing', async () => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'Network request failed' }),
      );
      const accountRepository = createAccountRepository({ supabaseService });

      const result = await accountRepository.deleteMine();

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });

    it('says the session is over', async () => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({
          kind: SupabaseErrorKind.DATABASE,
          code: 'P0001',
          message: 'NOT_AUTHENTICATED',
        }),
      );
      const accountRepository = createAccountRepository({ supabaseService });

      const result = await accountRepository.deleteMine();

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.NOT_AUTHENTICATED });
    });
  });
});
