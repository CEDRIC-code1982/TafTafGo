import { checkEmailCode, checkSignInCode, normalizeEmail } from '../../src/auth/helper';
import { AuthErrorCode, MAX_EMAIL_LENGTH } from '../../src/auth/types';

describe('normalizeEmail', () => {
  it.each([
    ['lea@example.com', 'lea@example.com'],
    ['  Lea.Martin@Example.COM ', 'lea.martin@example.com'],
    ['nora+covoit@mail.example.fr', 'nora+covoit@mail.example.fr'],
  ])('turns %p into %p', (email, expected) => {
    expect(normalizeEmail(email)._unsafeUnwrap()).toBe(expected);
  });

  it('accepts an address of the longest allowed length', () => {
    const domain = '@example.com';
    const email = `${'a'.repeat(MAX_EMAIL_LENGTH - domain.length)}${domain}`;

    expect(normalizeEmail(email).isOk()).toBe(true);
  });

  it.each([
    '',
    '   ',
    'lea',
    'lea@',
    '@example.com',
    'lea@example',
    'lea martin@example.com',
    'lea@@example.com',
    `${'a'.repeat(MAX_EMAIL_LENGTH)}@example.com`,
  ])('refuses %p', (email) => {
    expect(normalizeEmail(email)._unsafeUnwrapErr()).toEqual({
      code: AuthErrorCode.INVALID_EMAIL,
    });
  });
});

describe('checkSignInCode', () => {
  it('trims the code', () => {
    expect(checkSignInCode(' abc-123 ')._unsafeUnwrap()).toBe('abc-123');
  });

  it.each(['', '   '])('refuses %p', (code) => {
    expect(checkSignInCode(code)._unsafeUnwrapErr()).toEqual({
      code: AuthErrorCode.INVALID_LINK,
    });
  });
});

describe('checkEmailCode', () => {
  it('keeps a code of six digits', () => {
    expect(checkEmailCode('012345')._unsafeUnwrap()).toBe('012345');
  });

  it('removes the spaces a copy and paste brings', () => {
    expect(checkEmailCode(' 012 345\n')._unsafeUnwrap()).toBe('012345');
  });

  it.each(['', '12345', '1234567', '12a456', '12-456'])('refuses %p', (code) => {
    expect(checkEmailCode(code)._unsafeUnwrapErr()).toEqual({
      code: AuthErrorCode.INVALID_CODE,
    });
  });
});
