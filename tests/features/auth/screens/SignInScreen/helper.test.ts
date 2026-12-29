import {
  SIGN_IN_FORM_SCHEMA,
  toCodeErrorMessage,
  toEmailErrorMessage,
  toPasswordErrorMessage,
  toSendErrorMessage,
} from '@/features/auth/screens/SignInScreen/helper';
import { FR } from '@/locales';
import { AuthErrorCode, DomainErrorCode } from '@taftafgo/domain/types';

describe('SIGN_IN_FORM_SCHEMA', () => {
  it('accepts an address, trimmed', () => {
    expect(SIGN_IN_FORM_SCHEMA.parse({ email: '  lea@example.com ' })).toEqual({
      email: 'lea@example.com',
    });
  });

  it.each([
    ['', FR.signIn.emailRequired],
    ['   ', FR.signIn.emailRequired],
    ['lea@', FR.signIn.emailInvalid],
    ['lea.example.com', FR.signIn.emailInvalid],
  ])('refuses %p with a message saying how to fix it', (email, message) => {
    const result = SIGN_IN_FORM_SCHEMA.safeParse({ email });

    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

describe('toEmailErrorMessage', () => {
  it('says the address is invalid when the server refused it', () => {
    expect(toEmailErrorMessage({ code: AuthErrorCode.INVALID_EMAIL })).toBe(FR.signIn.emailInvalid);
  });

  it.each([null, { code: DomainErrorCode.OFFLINE }])('says nothing for %p', (error) => {
    expect(toEmailErrorMessage(error)).toBeUndefined();
  });
});

describe('toSendErrorMessage', () => {
  it.each([
    [AuthErrorCode.TOO_MANY_REQUESTS, FR.signIn.tooManyRequests],
    [DomainErrorCode.OFFLINE, FR.signIn.offline],
    [DomainErrorCode.UNEXPECTED, FR.signIn.unexpected],
  ])('explains %p', (code, message) => {
    expect(toSendErrorMessage({ code })).toBe(message);
  });

  it.each([null, { code: AuthErrorCode.INVALID_EMAIL }])('leaves %p to the field', (error) => {
    expect(toSendErrorMessage(error)).toBeUndefined();
  });
});

describe('toCodeErrorMessage', () => {
  it.each([
    [AuthErrorCode.INVALID_CODE, FR.signIn.codeInvalid],
    [AuthErrorCode.TOO_MANY_REQUESTS, FR.signIn.tooManyRequests],
    [DomainErrorCode.OFFLINE, FR.signIn.offline],
    [DomainErrorCode.UNEXPECTED, FR.signIn.signInFailed],
  ])('explains %p', (code, message) => {
    expect(toCodeErrorMessage({ code })).toBe(message);
  });

  it('says nothing before any attempt', () => {
    expect(toCodeErrorMessage(null)).toBeUndefined();
  });
});

describe('toPasswordErrorMessage', () => {
  it.each([
    [AuthErrorCode.INVALID_PASSWORD, FR.signIn.passwordInvalid],
    [AuthErrorCode.TOO_MANY_REQUESTS, FR.signIn.tooManyRequests],
    [DomainErrorCode.OFFLINE, FR.signIn.offline],
    [DomainErrorCode.UNEXPECTED, FR.signIn.signInFailed],
  ])('explains %p', (code, message) => {
    expect(toPasswordErrorMessage({ code })).toBe(message);
  });

  it('says nothing before any attempt', () => {
    expect(toPasswordErrorMessage(null)).toBeUndefined();
  });
});
