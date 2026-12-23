import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createProfileRepository } from '@/services/data/profile';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import { DomainErrorCode, ProfileErrorCode } from '@taftafgo/domain/types';

const createRepositoryAnswering = (data: unknown) => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(okAsync(data));

  return { supabaseService, profileRepository: createProfileRepository({ supabaseService }) };
};

describe('profileRepository', () => {
  describe('findMine', () => {
    it('calls get_my_profile and maps the profile', async () => {
      const { supabaseService, profileRepository } = createRepositoryAnswering([
        { first_name: 'Léa' },
      ]);

      const result = await profileRepository.findMine();

      expect(supabaseService.callRpc).toHaveBeenCalledWith('get_my_profile', {});
      expect(result._unsafeUnwrap()).toEqual({ firstName: 'Léa' });
    });

    it('gives no profile when the account has not set its first name yet', async () => {
      const { profileRepository } = createRepositoryAnswering([]);

      const result = await profileRepository.findMine();

      expect(result._unsafeUnwrap()).toBeNull();
    });

    it.each([
      ['two rows', [{ first_name: 'Léa' }, { first_name: 'Marc' }]],
      ['an empty first name', [{ first_name: '' }]],
      ['not an array', null],
    ])('reads an answer with %s as unexpected', async (_label, data) => {
      const { profileRepository } = createRepositoryAnswering(data);

      const result = await profileRepository.findMine();

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('saveFirstName', () => {
    it('calls set_profile with the first name', async () => {
      const { supabaseService, profileRepository } = createRepositoryAnswering(null);

      const result = await profileRepository.saveFirstName('Léa');

      expect(supabaseService.callRpc).toHaveBeenCalledWith('set_profile', { p_first_name: 'Léa' });
      expect(result.isOk()).toBe(true);
    });

    it('translates a first name the server refuses', async () => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({
          kind: SupabaseErrorKind.DATABASE,
          code: 'P0001',
          message: 'INVALID_FIRST_NAME',
        }),
      );
      const profileRepository = createProfileRepository({ supabaseService });

      const result = await profileRepository.saveFirstName('x'.repeat(41));

      expect(result._unsafeUnwrapErr()).toEqual({ code: ProfileErrorCode.INVALID_FIRST_NAME });
    });

    it('reads a lost connection as offline', async () => {
      const supabaseService = createFakeSupabaseService();
      supabaseService.callRpc.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'Network request failed' }),
      );
      const profileRepository = createProfileRepository({ supabaseService });

      const result = await profileRepository.saveFirstName('Léa');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });
  });
});
