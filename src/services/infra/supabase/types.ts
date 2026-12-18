import type { ResultAsync } from 'neverthrow';

export interface SupabaseServiceParams {
  url: string;
  publishableKey: string;
}

export const SupabaseErrorKind = {
  /** The server could not be reached: no network, timeout, request aborted. */
  NETWORK: 'network',
  /** The server answered with an error: a raised exception, a refused access… */
  DATABASE: 'database',
} as const;
export type SupabaseErrorKind = (typeof SupabaseErrorKind)[keyof typeof SupabaseErrorKind];

export interface SupabaseError {
  kind: SupabaseErrorKind;
  /** SQLSTATE or PostgREST code, e.g. P0001 for an exception raised by a function. */
  code?: string;
  /** The text of the error; for P0001, the code the function raised (e.g. GROUP_FULL). */
  message: string;
}

/** Generic access to Supabase: knows nothing of groups or trips. */
export interface SupabaseService {
  /** Calls a Postgres function exposed by PostgREST and returns its raw, unchecked result. */
  callRpc: (name: string, args: Record<string, unknown>) => ResultAsync<unknown, SupabaseError>;
}
