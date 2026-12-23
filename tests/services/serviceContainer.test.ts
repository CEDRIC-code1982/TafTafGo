import { createClient } from '@supabase/supabase-js';
import { getRandomBytes } from 'expo-crypto';
import { getItem, setItem } from 'expo-secure-store';
import { okAsync } from 'neverthrow';
import { createMMKV } from 'react-native-mmkv';

import { createServiceContainer } from '@/services/serviceContainer';
import { toGroupId } from '@taftafgo/domain/types';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    rpc: jest.fn(),
    auth: { startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() },
  })),
}));
// The device store loads its native module on import, which Jest does not have.
jest.mock('react-native-mmkv', () => ({
  createMMKV: jest.fn(() => ({ getString: jest.fn(), set: jest.fn(), remove: jest.fn() })),
}));
jest.mock('expo-crypto', () => ({ getRandomBytes: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'after-first-unlock-this-device-only',
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

const ENV = {
  supabaseUrl: 'https://example.supabase.co',
  supabasePublishableKey: 'sb_publishable_x',
};

describe('createServiceContainer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exposes the domain services and ports to the state layer', () => {
    const services = createServiceContainer({ env: ENV });

    expect(services.tripService.splitCost).toEqual(expect.any(Function));
    expect(services.groupService.joinGroup).toEqual(expect.any(Function));
    expect(services.clock.today).toEqual(expect.any(Function));
    expect(services.entitlements.canUse).toEqual(expect.any(Function));
    expect(services.queryCacheStorage.readString).toEqual(expect.any(Function));
  });

  it('builds one Supabase client from the environment, keeping the session', () => {
    createServiceContainer({ env: ENV });

    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient).toHaveBeenCalledWith(ENV.supabaseUrl, ENV.supabasePublishableKey, {
      auth: expect.objectContaining({ persistSession: true }),
    });
  });

  it('keeps the session in its own encrypted store', () => {
    (getItem as jest.Mock).mockReturnValue('cd'.repeat(16));
    createServiceContainer({ env: ENV });
    const options = (createClient as jest.Mock).mock.calls[0]?.[2] as {
      auth: { storage: { getItem: (key: string) => unknown } };
    };

    options.auth.storage.getItem('session');

    expect(getItem).toHaveBeenCalledWith('session-key', expect.any(Object));
    expect(createMMKV).toHaveBeenCalledWith({
      id: 'encrypted-session',
      encryptionKey: 'cd'.repeat(16),
      encryptionType: 'AES-256',
    });
  });

  it('uses the fake ports it is given, without building a Supabase client', async () => {
    const clock = { today: jest.fn() };
    const entitlements = { canUse: jest.fn() };
    const authRepository = {
      sendSignInLink: jest.fn(),
      completeSignIn: jest.fn(),
      verifyEmailCode: jest.fn(),
      getSession: jest.fn(),
      signOut: jest.fn(),
    };
    const groupRepository = {
      create: jest.fn(),
      preview: jest.fn(),
      join: jest.fn(() => okAsync(toGroupId('group-1')._unsafeUnwrap())),
    };

    const services = createServiceContainer({
      env: ENV,
      overrides: { authRepository, clock, entitlements, groupRepository },
    });
    const joined = await services.groupService.joinGroup('ABCD2345', 'device-1');

    expect(createClient).not.toHaveBeenCalled();
    expect(services.clock).toBe(clock);
    expect(services.entitlements).toBe(entitlements);
    expect(joined._unsafeUnwrap()).toBe('group-1');
  });

  it('encrypts the query cache with a key created on first use and kept in the keychain', () => {
    (getItem as jest.Mock).mockReturnValue(null);
    (getRandomBytes as jest.Mock).mockReturnValue(new Uint8Array(16).fill(171));
    const services = createServiceContainer({ env: ENV });

    expect(createMMKV).not.toHaveBeenCalled();

    services.queryCacheStorage.readString('tanstack-query');

    const key = 'ab'.repeat(16);
    expect(getRandomBytes).toHaveBeenCalledWith(16);
    expect(setItem).toHaveBeenCalledWith('query-cache-key', key, expect.any(Object));
    expect(createMMKV).toHaveBeenCalledWith({
      id: 'encrypted-query-cache',
      encryptionKey: key,
      encryptionType: 'AES-256',
    });
  });
});
