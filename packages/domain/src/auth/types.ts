import type { ResultAsync } from 'neverthrow';

import type { DomainErrorCode, UserId } from '../shared/types';

/** Longest e-mail address an account may use (RFC 5321 path limit). */
export const MAX_EMAIL_LENGTH = 254;

/** Digits of the code the sign-in e-mail carries; the auth server is set to the same length. */
export const EMAIL_CODE_LENGTH = 6;

export const AuthErrorCode = {
  /** Not an e-mail address: refused before any request is sent. */
  INVALID_EMAIL: 'invalidEmail',
  /** Wrong, expired or already used: the server does not tell them apart. */
  INVALID_CODE: 'invalidCode',
  /** Expired, already used, or opened on another device: the app cannot tell them apart. */
  INVALID_LINK: 'invalidLink',
  /** Wrong password, or an account without one: the server does not tell them apart. */
  INVALID_PASSWORD: 'invalidPassword',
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
 * Port to the accounts. Members have no password: the server e-mails a code, and may add
 * a link. Typing the code in the app opens a session through verifyEmailCode; opening the
 * link on this device hands back a one-time code that completeSignIn exchanges for one.
 * Only the demonstration accounts, whose mailbox the store reviewers cannot open, sign in
 * with a password.
 */
export interface AuthRepository {
  sendSignInLink: (email: string) => ResultAsync<void, AuthError>;
  completeSignIn: (code: string) => ResultAsync<AuthSession, AuthError>;
  verifyEmailCode: (email: string, code: string) => ResultAsync<AuthSession, AuthError>;
  /** For the demonstration accounts alone (isDemonstrationEmail). */
  verifyPassword: (email: string, password: string) => ResultAsync<AuthSession, AuthError>;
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
  signInWithEmailCode: (email: string, code: string) => ResultAsync<AuthSession, AuthError>;
  /** For the demonstration accounts alone (isDemonstrationEmail). */
  signInWithPassword: (email: string, password: string) => ResultAsync<AuthSession, AuthError>;
  getSession: () => ResultAsync<AuthSession | null, AuthError>;
  signOut: () => ResultAsync<void, AuthError>;
}
