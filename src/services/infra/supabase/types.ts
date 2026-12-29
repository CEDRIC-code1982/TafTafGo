import type { Result, ResultAsync } from 'neverthrow';

/**
 * Where the client keeps the session and the sign-in proof between two launches. The
 * service never learns why a read or a write failed: a session it cannot read is no session.
 */
export interface SupabaseSessionStorage {
  readString: (key: string) => Result<string | null, unknown>;
  writeString: (key: string, value: string) => Result<void, unknown>;
  remove: (key: string) => Result<void, unknown>;
}

export interface SupabaseServiceParams {
  url: string;
  publishableKey: string;
  sessionStorage: SupabaseSessionStorage;
}

export const SupabaseErrorKind = {
  /** The server could not be reached: no network, timeout, request aborted. */
  NETWORK: 'network',
  /** The server answered with an error: a raised exception, a refused access, an expired link… */
  DATABASE: 'database',
} as const;
export type SupabaseErrorKind = (typeof SupabaseErrorKind)[keyof typeof SupabaseErrorKind];

export interface SupabaseError {
  kind: SupabaseErrorKind;
  /**
   * SQLSTATE or PostgREST code, e.g. P0001 for an exception raised by a function; for the
   * accounts, the code of the auth server, e.g. otp_expired.
   */
  code?: string;
  /** The text of the error; for P0001, the code the function raised (e.g. GROUP_FULL). */
  message: string;
}

/** The account signed in on this device, as the auth server describes it. */
export interface SupabaseUser {
  id: string;
  email?: string;
}

export interface RpcOptions {
  /**
   * Past this time the call is given up with a NETWORK error, for a caller that cannot wait for
   * a request without an answer. The server may still have run the function.
   */
  maxDurationMs?: number;
}

/** Generic access to Supabase: knows nothing of groups or trips. */
export interface SupabaseService {
  /** Calls a Postgres function exposed by PostgREST and returns its raw, unchecked result. */
  callRpc: (
    name: string,
    args: Record<string, unknown>,
    options?: RpcOptions,
  ) => ResultAsync<unknown, SupabaseError>;
  /**
   * E-mails a one-time sign-in link, creating the account on first use. Opening it leads to
   * redirectTo with a `code` parameter, to pass to exchangeAuthCode on this device.
   */
  sendEmailLink: (email: string, redirectTo: string) => ResultAsync<void, SupabaseError>;
  /** Exchanges the code of a sign-in link for a session, kept in the session storage. */
  exchangeAuthCode: (code: string) => ResultAsync<SupabaseUser, SupabaseError>;
  /** Opens a session with the code the sign-in e-mail carries, kept in the session storage. */
  verifyEmailOtp: (email: string, token: string) => ResultAsync<SupabaseUser, SupabaseError>;
  /** Opens a session with the password of an account, kept in the session storage. */
  signInWithPassword: (email: string, password: string) => ResultAsync<SupabaseUser, SupabaseError>;
  /** The account of the kept session, refreshed when it expired; null when there is none. */
  getCurrentUser: () => ResultAsync<SupabaseUser | null, SupabaseError>;
  /** Forgets the session on this device, even offline. */
  signOut: () => ResultAsync<void, SupabaseError>;
}
