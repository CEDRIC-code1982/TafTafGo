import { createClient } from '@supabase/supabase-js';

import { createSupabaseService, SupabaseErrorKind } from '@/services/infra/supabase';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));

const PARAMS = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_x' };

const mockRpc = jest.fn();

describe('supabaseService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    (createClient as jest.Mock).mockReturnValue({ rpc: mockRpc });
  });

  it('creates a client that keeps no session until signing in exists', () => {
    createSupabaseService(PARAMS);

    expect(createClient).toHaveBeenCalledWith(PARAMS.url, PARAMS.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  });

  describe('callRpc', () => {
    it('returns the data of the function', async () => {
      mockRpc.mockResolvedValue({ data: [{ id: 1 }], error: null, status: 200 });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.callRpc('join_group', { p_code: 'ABCD2345' });

      expect(mockRpc).toHaveBeenCalledWith('join_group', { p_code: 'ABCD2345' });
      expect(result._unsafeUnwrap()).toEqual([{ id: 1 }]);
    });

    it('reports an error the server answered as a database error, with its code', async () => {
      mockRpc.mockResolvedValue({
        data: null,
        error: { code: 'P0001', message: 'GROUP_FULL' },
        status: 400,
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.callRpc('join_group', {});

      expect(result._unsafeUnwrapErr()).toEqual({
        kind: SupabaseErrorKind.DATABASE,
        code: 'P0001',
        message: 'GROUP_FULL',
      });
    });

    it('reports a request that never got an answer as a network error', async () => {
      mockRpc.mockResolvedValue({
        data: null,
        error: { code: '', message: 'TypeError: Network request failed' },
        status: 0,
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.callRpc('join_group', {});

      expect(result._unsafeUnwrapErr().kind).toBe(SupabaseErrorKind.NETWORK);
    });

    it('reports a rejected call as a network error instead of throwing', async () => {
      mockRpc.mockRejectedValue(new Error('aborted'));
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.callRpc('join_group', {});

      expect(result._unsafeUnwrapErr()).toEqual({
        kind: SupabaseErrorKind.NETWORK,
        message: 'Error: aborted',
      });
    });
  });
});
