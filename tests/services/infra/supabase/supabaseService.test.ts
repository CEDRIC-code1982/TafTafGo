import { AuthApiError, AuthRetryableFetchError, createClient } from '@supabase/supabase-js';
import { ok } from 'neverthrow';
import { AppState } from 'react-native';

import { createSupabaseService, SupabaseErrorKind } from '@/services/infra/supabase';

jest.mock('@supabase/supabase-js', () => ({
  ...jest.requireActual<object>('@supabase/supabase-js'),
  createClient: jest.fn(),
}));

const sessionStorage = {
  readString: jest.fn(() => ok(null)),
  writeString: jest.fn(() => ok(undefined)),
  remove: jest.fn(() => ok(undefined)),
};

const PARAMS = {
  url: 'https://example.supabase.co',
  publishableKey: 'sb_publishable_x',
  sessionStorage,
};

const USER = { id: 'user-1', email: 'lea@example.com' };

const mockRpc = jest.fn();
const mockUnsubscribe = jest.fn();
const mockAuth = {
  onAuthStateChange: jest.fn(),
  signInWithOtp: jest.fn(),
  exchangeCodeForSession: jest.fn(),
  verifyOtp: jest.fn(),
  signInWithPassword: jest.fn(),
  getSession: jest.fn(),
  signOut: jest.fn(),
  startAutoRefresh: jest.fn(),
  stopAutoRefresh: jest.fn(),
};

describe('supabaseService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    (createClient as jest.Mock).mockReturnValue({ rpc: mockRpc, auth: mockAuth });
    mockAuth.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: mockUnsubscribe } },
    });
  });

  describe('client', () => {
    it('keeps the session in the given storage and signs in with PKCE', () => {
      createSupabaseService(PARAMS);

      expect(createClient).toHaveBeenCalledWith(PARAMS.url, PARAMS.publishableKey, {
        auth: expect.objectContaining({
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        }),
      });
    });

    it('refreshes the session only while the app is in the foreground', () => {
      const addEventListener = jest.spyOn(AppState, 'addEventListener');
      createSupabaseService(PARAMS);
      const listener = addEventListener.mock.calls[0]?.[1];

      listener?.('background');
      expect(mockAuth.stopAutoRefresh).toHaveBeenCalled();
      listener?.('active');
      expect(mockAuth.startAutoRefresh).toHaveBeenCalled();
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

    describe('with a time limit', () => {
      /** A request that the client can abort, and the signal it was given. */
      const mockAbortableRpc = (answer: Promise<unknown>) => {
        const abortSignal = jest.fn((_signal: AbortSignal) => answer);
        mockRpc.mockReturnValue({ abortSignal });

        return { getSignal: () => abortSignal.mock.calls[0]?.[0] };
      };

      beforeEach(() => {
        jest.useFakeTimers();
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      it('returns the data that comes in time, and leaves no timer behind', async () => {
        const { getSignal } = mockAbortableRpc(
          Promise.resolve({ data: 'done', error: null, status: 200 }),
        );
        const supabaseService = createSupabaseService(PARAMS);

        const result = await supabaseService.callRpc('join_group', {}, { maxDurationMs: 5000 });

        expect(result._unsafeUnwrap()).toBe('done');
        expect(getSignal()?.aborted).toBe(false);
        expect(jest.getTimerCount()).toBe(0);
      });

      it('gives up on a request without an answer, as a network error', async () => {
        const { getSignal } = mockAbortableRpc(new Promise(() => undefined));
        const supabaseService = createSupabaseService(PARAMS);
        const handleEnd = jest.fn();

        const calling = supabaseService.callRpc('join_group', {}, { maxDurationMs: 5000 });
        void calling.then(handleEnd);
        await jest.advanceTimersByTimeAsync(4999);
        expect(handleEnd).not.toHaveBeenCalled();
        await jest.advanceTimersByTimeAsync(1);

        expect((await calling)._unsafeUnwrapErr()).toEqual({
          kind: SupabaseErrorKind.NETWORK,
          message: 'Error: No answer after 5000 ms',
        });
        expect(getSignal()?.aborted).toBe(true);
      });
    });
  });

  describe('sendEmailLink', () => {
    it('asks for a link leading back to the app', async () => {
      mockAuth.signInWithOtp.mockResolvedValue({ data: {}, error: null });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.sendEmailLink('lea@example.com', 'app://callback');

      expect(result.isOk()).toBe(true);
      expect(mockAuth.signInWithOtp).toHaveBeenCalledWith({
        email: 'lea@example.com',
        options: { emailRedirectTo: 'app://callback', shouldCreateUser: true },
      });
    });

    it('reports the code of a refused request', async () => {
      mockAuth.signInWithOtp.mockResolvedValue({
        data: {},
        error: new AuthApiError('Too many', 429, 'over_email_send_rate_limit'),
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.sendEmailLink('lea@example.com', 'app://callback');

      expect(result._unsafeUnwrapErr()).toEqual({
        kind: SupabaseErrorKind.DATABASE,
        code: 'over_email_send_rate_limit',
        message: 'Too many',
      });
    });

    it('reports a failed fetch as a network error', async () => {
      mockAuth.signInWithOtp.mockResolvedValue({
        data: {},
        error: new AuthRetryableFetchError('Network request failed', 0),
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.sendEmailLink('lea@example.com', 'app://callback');

      expect(result._unsafeUnwrapErr().kind).toBe(SupabaseErrorKind.NETWORK);
    });
  });

  describe('exchangeAuthCode', () => {
    it('returns the account the code signed in', async () => {
      mockAuth.exchangeCodeForSession.mockResolvedValue({
        data: { user: USER, session: {} },
        error: null,
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.exchangeAuthCode('code-1');

      expect(mockAuth.exchangeCodeForSession).toHaveBeenCalledWith('code-1');
      expect(result._unsafeUnwrap()).toEqual(USER);
    });

    it('reports an expired code', async () => {
      mockAuth.exchangeCodeForSession.mockResolvedValue({
        data: { user: null, session: null },
        error: new AuthApiError('Expired', 403, 'flow_state_expired'),
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.exchangeAuthCode('code-1');

      expect(result._unsafeUnwrapErr().code).toBe('flow_state_expired');
    });

    it('refuses an answer without account', async () => {
      mockAuth.exchangeCodeForSession.mockResolvedValue({
        data: { user: null, session: null },
        error: null,
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.exchangeAuthCode('code-1');

      expect(result._unsafeUnwrapErr().kind).toBe(SupabaseErrorKind.DATABASE);
    });
  });

  describe('verifyEmailOtp', () => {
    it('returns the account the e-mail code signed in', async () => {
      mockAuth.verifyOtp.mockResolvedValue({ data: { user: USER, session: {} }, error: null });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.verifyEmailOtp('lea@example.com', '012345');

      expect(mockAuth.verifyOtp).toHaveBeenCalledWith({
        email: 'lea@example.com',
        token: '012345',
        type: 'email',
      });
      expect(result._unsafeUnwrap()).toEqual(USER);
    });

    it('reports a wrong or expired code', async () => {
      mockAuth.verifyOtp.mockResolvedValue({
        data: { user: null, session: null },
        error: new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'),
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.verifyEmailOtp('lea@example.com', '012345');

      expect(result._unsafeUnwrapErr().code).toBe('otp_expired');
    });

    it('reports a rejected call as a network error instead of throwing', async () => {
      mockAuth.verifyOtp.mockRejectedValue(new Error('aborted'));
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.verifyEmailOtp('lea@example.com', '012345');

      expect(result._unsafeUnwrapErr().kind).toBe(SupabaseErrorKind.NETWORK);
    });
  });

  describe('signInWithPassword', () => {
    it('returns the account the password signed in', async () => {
      mockAuth.signInWithPassword.mockResolvedValue({
        data: { user: USER, session: {} },
        error: null,
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.signInWithPassword('lea@example.com', 'secret');

      expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({
        email: 'lea@example.com',
        password: 'secret',
      });
      expect(result._unsafeUnwrap()).toEqual(USER);
    });

    it('reports a wrong password', async () => {
      mockAuth.signInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.signInWithPassword('lea@example.com', 'secret');

      expect(result._unsafeUnwrapErr().code).toBe('invalid_credentials');
    });

    it('reports a rejected call as a network error instead of throwing', async () => {
      mockAuth.signInWithPassword.mockRejectedValue(new Error('aborted'));
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.signInWithPassword('lea@example.com', 'secret');

      expect(result._unsafeUnwrapErr().kind).toBe(SupabaseErrorKind.NETWORK);
    });
  });

  describe('getCurrentUser', () => {
    it('returns the account of the kept session, without e-mail when it has none', async () => {
      mockAuth.getSession.mockResolvedValue({
        data: { session: { user: { id: 'user-1' } } },
        error: null,
      });
      const supabaseService = createSupabaseService(PARAMS);

      expect((await supabaseService.getCurrentUser())._unsafeUnwrap()).toEqual({ id: 'user-1' });
    });

    it('returns null without session', async () => {
      mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: null });
      const supabaseService = createSupabaseService(PARAMS);

      expect((await supabaseService.getCurrentUser())._unsafeUnwrap()).toBeNull();
    });

    it('reports a refresh that failed', async () => {
      mockAuth.getSession.mockResolvedValue({
        data: { session: null },
        error: new AuthRetryableFetchError('Network request failed', 0),
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.getCurrentUser();

      expect(result._unsafeUnwrapErr().kind).toBe(SupabaseErrorKind.NETWORK);
    });

    it('reports a rejected call as a network error', async () => {
      mockAuth.getSession.mockRejectedValue(new Error('aborted'));
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.getCurrentUser();

      expect(result._unsafeUnwrapErr().kind).toBe(SupabaseErrorKind.NETWORK);
    });
  });

  describe('signOut', () => {
    it('signs out of this device only, whatever the server answers', async () => {
      mockAuth.signOut.mockResolvedValue({
        error: new AuthRetryableFetchError('Network request failed', 0),
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.signOut();

      expect(result.isOk()).toBe(true);
      expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    });

    it('does not wait for a silent server once the session has left the device', async () => {
      mockAuth.signOut.mockReturnValue(new Promise(() => undefined));
      mockAuth.onAuthStateChange.mockImplementation((listener: (event: string) => void) => {
        queueMicrotask(() => listener('SIGNED_OUT'));

        return { data: { subscription: { unsubscribe: mockUnsubscribe } } };
      });
      const supabaseService = createSupabaseService(PARAMS);

      const result = await supabaseService.signOut();

      expect(result.isOk()).toBe(true);
      expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
    });
  });
});
