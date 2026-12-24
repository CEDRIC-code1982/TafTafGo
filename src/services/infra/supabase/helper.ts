import {
  isAuthRetryableFetchError,
  type AuthError,
  type SupportedStorage,
  type User,
} from '@supabase/supabase-js';

import {
  SupabaseErrorKind,
  type SupabaseError,
  type SupabaseSessionStorage,
  type SupabaseUser,
} from './types';

/** A promise that rejected: the request never got an answer. */
export const toNetworkError = (cause: unknown): SupabaseError => ({
  kind: SupabaseErrorKind.NETWORK,
  message: String(cause),
});

/** An error of the auth server; a failed fetch or a 502 to 504 is retryable, so a network one. */
export const toAuthFailure = (error: AuthError): SupabaseError => {
  const kind = isAuthRetryableFetchError(error)
    ? SupabaseErrorKind.NETWORK
    : SupabaseErrorKind.DATABASE;

  if (error.code === undefined) {
    return { kind, message: error.message };
  }

  return { kind, code: error.code, message: error.message };
};

export const toSupabaseUser = (user: User): SupabaseUser => {
  if (user.email === undefined) {
    return { id: user.id };
  }

  return { id: user.id, email: user.email };
};

/**
 * Adapts the session storage to the one the auth client expects. The client must never see
 * an exception: an unreadable value is read as absent, and a failed write only means that
 * the user signs in again at the next launch.
 */
export const toAuthStorage = (storage: SupabaseSessionStorage): SupportedStorage => ({
  getItem: (key) => storage.readString(key).unwrapOr(null),
  setItem: (key, value) => {
    storage.writeString(key, value);
  },
  removeItem: (key) => {
    storage.remove(key);
  },
});
