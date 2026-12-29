import { createClient, type AuthError, type Subscription, type User } from '@supabase/supabase-js';
import { ResultAsync, errAsync, okAsync } from 'neverthrow';
import { AppState } from 'react-native';

import {
  settleWithin,
  toAuthFailure,
  toAuthStorage,
  toNetworkError,
  toSupabaseUser,
} from './helper';
import {
  SupabaseErrorKind,
  type RpcOptions,
  type SupabaseError,
  type SupabaseService,
  type SupabaseServiceParams,
  type SupabaseUser,
} from './types';

/** What the sign-in calls of supabase-js answer, reduced to what the app reads. */
interface SignInResponse {
  data: { user: User | null };
  error: AuthError | null;
}

// PostgREST reports a request that never reached the server with status 0.
const NO_RESPONSE_STATUS = 0;

/** The only module of the app that imports @supabase/*. */
export const createSupabaseService = (params: SupabaseServiceParams): SupabaseService => {
  // PKCE: the link carries a code that only this device, which kept the matching proof in
  // the session storage, can exchange. The app reads the code itself from the deep link.
  const client = createClient(params.url, params.publishableKey, {
    auth: {
      flowType: 'pkce',
      storage: toAuthStorage(params.sessionStorage),
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });

  // Outside a browser the client does not know when the app is in the foreground: the
  // session is refreshed only while it is. The state is unknown (null) before the first
  // change on some platforms.
  const syncAutoRefresh = (state: string | null | undefined) => {
    if (state === 'active') {
      void client.auth.startAutoRefresh();
    } else {
      void client.auth.stopAutoRefresh();
    }
  };
  syncAutoRefresh(AppState.currentState);
  AppState.addEventListener('change', syncAutoRefresh);

  const sendRpc = async (name: string, args: Record<string, unknown>, options?: RpcOptions) => {
    const maxDurationMs = options?.maxDurationMs;
    if (maxDurationMs === undefined) {
      return client.rpc(name, args);
    }

    return settleWithin((signal) => client.rpc(name, args).abortSignal(signal), maxDurationMs);
  };

  const callRpc: SupabaseService['callRpc'] = (name, args, options) =>
    ResultAsync.fromPromise(sendRpc(name, args, options), toNetworkError).andThen((response) => {
      if (response.error !== null) {
        const kind =
          response.status === NO_RESPONSE_STATUS
            ? SupabaseErrorKind.NETWORK
            : SupabaseErrorKind.DATABASE;

        return errAsync<unknown, SupabaseError>({
          kind,
          code: response.error.code,
          message: response.error.message,
        });
      }

      return okAsync<unknown, SupabaseError>(response.data);
    });

  const sendEmailLink: SupabaseService['sendEmailLink'] = (email, redirectTo) =>
    ResultAsync.fromPromise(
      client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
      }),
      toNetworkError,
    ).andThen((response) => {
      if (response.error !== null) {
        return errAsync<void, SupabaseError>(toAuthFailure(response.error));
      }

      return okAsync<void, SupabaseError>(undefined);
    });

  // Every way of opening a session answers with the account, or with why it refused.
  const toSignedInUser = (response: SignInResponse) => {
    if (response.error !== null) {
      return errAsync<SupabaseUser, SupabaseError>(toAuthFailure(response.error));
    }
    if (response.data.user === null) {
      return errAsync<SupabaseUser, SupabaseError>({
        kind: SupabaseErrorKind.DATABASE,
        message: 'The sign-in returned no user',
      });
    }

    return okAsync<SupabaseUser, SupabaseError>(toSupabaseUser(response.data.user));
  };

  const exchangeAuthCode: SupabaseService['exchangeAuthCode'] = (code) =>
    ResultAsync.fromPromise(client.auth.exchangeCodeForSession(code), toNetworkError).andThen(
      toSignedInUser,
    );

  // The code of the e-mail is checked against the address alone: no PKCE proof is involved, so
  // it works whichever device asked for it.
  const verifyEmailOtp: SupabaseService['verifyEmailOtp'] = (email, token) =>
    ResultAsync.fromPromise(
      client.auth.verifyOtp({ email, token, type: 'email' }),
      toNetworkError,
    ).andThen(toSignedInUser);

  const signInWithPassword: SupabaseService['signInWithPassword'] = (email, password) =>
    ResultAsync.fromPromise(
      client.auth.signInWithPassword({ email, password }),
      toNetworkError,
    ).andThen(toSignedInUser);

  const getCurrentUser: SupabaseService['getCurrentUser'] = () =>
    ResultAsync.fromPromise(client.auth.getSession(), toNetworkError).andThen((response) => {
      if (response.error !== null) {
        return errAsync<SupabaseUser | null, SupabaseError>(toAuthFailure(response.error));
      }
      const session = response.data.session;
      if (session === null) {
        return okAsync<SupabaseUser | null, SupabaseError>(null);
      }

      return okAsync<SupabaseUser | null, SupabaseError>(toSupabaseUser(session.user));
    });

  // The local scope removes the session from this device before calling the server, which
  // only revokes the refresh token: a failure of that call does not keep anybody signed in.
  // Nor does it have to be waited for: Android never gives up on a request without an answer, so
  // the sign-out is done as soon as the client says that the session has left the device.
  const signOut: SupabaseService['signOut'] = () => {
    let subscription: Subscription | undefined;
    const sessionRemoval = new Promise<void>((resolve) => {
      const { data } = client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') {
          resolve();
        }
      });
      subscription = data.subscription;
    });
    const firstEnd = Promise.race([sessionRemoval, client.auth.signOut({ scope: 'local' })]);

    return ResultAsync.fromPromise(
      firstEnd.finally(() => subscription?.unsubscribe()),
      toNetworkError,
    ).map(() => undefined);
  };

  return {
    callRpc,
    sendEmailLink,
    exchangeAuthCode,
    verifyEmailOtp,
    signInWithPassword,
    getCurrentUser,
    signOut,
  };
};
