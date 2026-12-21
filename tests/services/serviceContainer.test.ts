import { createClient } from '@supabase/supabase-js';
import { okAsync } from 'neverthrow';

import { createServiceContainer } from '@/services/serviceContainer';
import { toGroupId } from '@taftafgo/domain/types';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn(() => ({ rpc: jest.fn() })) }));
// The device store loads its native module on import, which Jest does not have.
jest.mock('react-native-mmkv', () => ({ createMMKV: jest.fn() }));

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

  it('builds the Supabase client from the environment', () => {
    createServiceContainer({ env: ENV });

    expect(createClient).toHaveBeenCalledWith(ENV.supabaseUrl, ENV.supabasePublishableKey, {
      auth: expect.objectContaining({ persistSession: false }),
    });
  });

  it('uses the fake ports it is given, without building a Supabase client', async () => {
    const clock = { today: jest.fn() };
    const entitlements = { canUse: jest.fn() };
    const groupRepository = {
      create: jest.fn(),
      preview: jest.fn(),
      join: jest.fn(() => okAsync(toGroupId('group-1')._unsafeUnwrap())),
    };

    const services = createServiceContainer({
      env: ENV,
      overrides: { clock, entitlements, groupRepository },
    });
    const joined = await services.groupService.joinGroup('ABCD2345', 'device-1');

    expect(createClient).not.toHaveBeenCalled();
    expect(services.clock).toBe(clock);
    expect(services.entitlements).toBe(entitlements);
    expect(joined._unsafeUnwrap()).toBe('group-1');
  });
});
