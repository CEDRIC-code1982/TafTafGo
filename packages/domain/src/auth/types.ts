import type { ResultAsync } from 'neverthrow';

import type { DomainErrorCode, UserId } from '../shared/types';

/** Longest e-mail address an account may use (RFC 5321 path limit). */
export const MAX_EMAIL_LENGTH = 254;

export const AuthErrorCode = {
  /** Not an e-mail address: refused before any request is sent. */
  INVALID_EMAIL: 'invalidEmail',
  /** Expired, already used, or opened on another device: the app cannot tell them apart. */
  INVALID_LINK: 'invalidLink',
  /** Too many links asked for in a short time: wait before asking again. */
  TOO_MANY_REQUESTS: 'tooManyRequests',
} as const;
export type AuthErrorCode = (typeof AuthErrorCode)[keyof typeof AuthErrorCode];

export interface AuthError {
  code: AuthErrorCode | DomainErrorCode;
}

/** Who is signed in on this device. Tokens never leave the infra layer. */
export interface AuthSession {
  userId: UserId;
  email: string;
}

/**
 * Port to the accounts. Signing in has no password: the server e-mails a link, and opening
 * it on this device hands back a one-time code that completeSignIn exchanges for a session.
 */
export interface AuthRepository {
  sendSignInLink: (email: string) => ResultAsync<void, AuthError>;
  completeSignIn: (code: string) => ResultAsync<AuthSession, AuthError>;
  /** The session kept on this device, or null when nobody is signed in. */
  getSession: () => ResultAsync<AuthSession | null, AuthError>;
  signOut: () => ResultAsync<void, AuthError>;
}

export interface AuthServiceParams {
  authRepository: AuthRepository;
}

export interface AuthService {
  requestSignInLink: (email: string) => ResultAsync<void, AuthError>;
  completeSignIn: (code: string) => ResultAsync<AuthSession, AuthError>;
  getSession: () => ResultAsync<AuthSession | null, AuthError>;
  signOut: () => ResultAsync<void, AuthError>;
}
