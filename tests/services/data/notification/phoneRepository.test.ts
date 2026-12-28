import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createPhoneRepository, PhonePlatform } from '@/services/data/notification';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import { DomainErrorCode } from '@taftafgo/domain/types';

/** Neither call may wait for ever: the next registrations and removals wait for it. */
const TIME_LIMIT = { maxDurationMs: 15000 };

const createRepository = () => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(okAsync(null));

  return {
    supabaseService,
    phoneRepository: createPhoneRepository({ platform: PhonePlatform.ANDROID, supabaseService }),
  };
};

describe('phoneRepository', () => {
  it('registers the address with the platform of the phone', async () => {
    const { supabaseService, phoneRepository } = createRepository();

    const registered = await phoneRepository.register('address-1');

    expect(registered.isOk()).toBe(true);
    expect(supabaseService.callRpc).toHaveBeenCalledWith(
      'register_phone',
      { p_push_token: 'address-1', p_platform: 'android' },
      TIME_LIMIT,
    );
  });

  it('removes an address', async () => {
    const { supabaseService, phoneRepository } = createRepository();

    const removed = await phoneRepository.unregister('address-1');

    expect(removed.isOk()).toBe(true);
    expect(supabaseService.callRpc).toHaveBeenCalledWith(
      'unregister_phone',
      { p_push_token: 'address-1' },
      TIME_LIMIT,
    );
  });

  it.each([
    ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
    ['PUSH_TOKEN_INVALID', DomainErrorCode.INVALID_INPUT],
    ['PLATFORM_INVALID', DomainErrorCode.INVALID_INPUT],
  ])('translates the server error %s', async (message, code) => {
    const { supabaseService, phoneRepository } = createRepository();
    supabaseService.callRpc.mockReturnValue(
      errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message }),
    );

    const registered = await phoneRepository.register('address-1');

    expect(registered._unsafeUnwrapErr()).toMatchObject({ code });
  });

  it('says that the removal could not reach the server', async () => {
    const { supabaseService, phoneRepository } = createRepository();
    supabaseService.callRpc.mockReturnValue(
      errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'Network request failed' }),
    );

    const removed = await phoneRepository.unregister('address-1');

    expect(removed._unsafeUnwrapErr()).toMatchObject({ code: DomainErrorCode.OFFLINE });
  });
});
