import { errAsync, okAsync } from 'neverthrow';

import { createAuthService } from '../../src/auth/authService';
import { AuthErrorCode, type AuthRepository, type AuthSession } from '../../src/auth/types';
import { toUserId } from '../../src/shared/ids';
import { DomainErrorCode } from '../../src/shared/types';

const SESSION: AuthSession = {
  userId: toUserId('user-1')._unsafeUnwrap(),
  email: 'lea@example.com',
};

const createFakeRepository = (): jest.Mocked<AuthRepository> => ({
  sendSignInLink: jest.fn<
    ReturnType<AuthRepository['sendSignInLink']>,
    Parameters<AuthRepository['sendSignInLink']>
  >(() => okAsync(undefined)),
  completeSignIn: jest.fn<
    ReturnType<AuthRepository['completeSignIn']>,
    Parameters<AuthRepository['completeSignIn']>
  >(() => okAsync(SESSION)),
  verifyEmailCode: jest.fn<
    ReturnType<AuthRepository['verifyEmailCode']>,
    Parameters<AuthRepository['verifyEmailCode']>
  >(() => okAsync(SESSION)),
  verifyPassword: jest.fn<
    ReturnType<AuthRepository['verifyPassword']>,
    Parameters<AuthRepository['verifyPassword']>
  >(() => okAsync(SESSION)),
  getSession: jest.fn<
    ReturnType<AuthRepository['getSession']>,
    Parameters<AuthRepository['getSession']>
  >(() => okAsync(SESSION)),
  signOut: jest.fn<ReturnType<AuthRepository['signOut']>, Parameters<AuthRepository['signOut']>>(
    () => okAsync(undefined),
  ),
});

describe('authService', () => {
  describe('requestSignInLink', () => {
    it('sends the link to the normalized address', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.requestSignInLink('  Lea@Example.com ');

      expect(result.isOk()).toBe(true);
      expect(authRepository.sendSignInLink).toHaveBeenCalledWith('lea@example.com');
    });

    it('refuses an invalid address without calling the server', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.requestSignInLink('lea@');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_EMAIL });
      expect(authRepository.sendSignInLink).not.toHaveBeenCalled();
    });

    it('passes the server error on', async () => {
      const authRepository = createFakeRepository();
      authRepository.sendSignInLink.mockReturnValueOnce(
        errAsync({ code: AuthErrorCode.TOO_MANY_REQUESTS }),
      );
      const authService = createAuthService({ authRepository });

      const result = await authService.requestSignInLink('lea@example.com');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.TOO_MANY_REQUESTS });
    });
  });

  describe('completeSignIn', () => {
    it('exchanges the trimmed code for a session', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.completeSignIn(' code-1 ');

      expect(result._unsafeUnwrap()).toEqual(SESSION);
      expect(authRepository.completeSignIn).toHaveBeenCalledWith('code-1');
    });

    it('refuses a link without code without calling the server', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.completeSignIn('');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_LINK });
      expect(authRepository.completeSignIn).not.toHaveBeenCalled();
    });
  });

  describe('signInWithEmailCode', () => {
    it('checks the code against the normalized address', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.signInWithEmailCode(' Lea@Example.com ', '012 345');

      expect(result._unsafeUnwrap()).toEqual(SESSION);
      expect(authRepository.verifyEmailCode).toHaveBeenCalledWith('lea@example.com', '012345');
    });

    it('refuses an invalid address without calling the server', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.signInWithEmailCode('lea@', '012345');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_EMAIL });
      expect(authRepository.verifyEmailCode).not.toHaveBeenCalled();
    });

    it('refuses a malformed code without calling the server', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.signInWithEmailCode('lea@example.com', '1234');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_CODE });
      expect(authRepository.verifyEmailCode).not.toHaveBeenCalled();
    });

    it('passes the server error on', async () => {
      const authRepository = createFakeRepository();
      authRepository.verifyEmailCode.mockReturnValueOnce(
        errAsync({ code: AuthErrorCode.INVALID_CODE }),
      );
      const authService = createAuthService({ authRepository });

      const result = await authService.signInWithEmailCode('lea@example.com', '012345');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_CODE });
    });
  });

  describe('signInWithPassword', () => {
    it('checks the trimmed password against the normalized address', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.signInWithPassword(' Lea@Example.com ', ' secret ');

      expect(result._unsafeUnwrap()).toEqual(SESSION);
      expect(authRepository.verifyPassword).toHaveBeenCalledWith('lea@example.com', 'secret');
    });

    it.each([
      ['lea@', 'secret', AuthErrorCode.INVALID_EMAIL],
      ['lea@example.com', '  ', AuthErrorCode.INVALID_PASSWORD],
    ])('refuses %p with %p without calling the server', async (email, password, code) => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      const result = await authService.signInWithPassword(email, password);

      expect(result._unsafeUnwrapErr()).toEqual({ code });
      expect(authRepository.verifyPassword).not.toHaveBeenCalled();
    });

    it('passes the server error on', async () => {
      const authRepository = createFakeRepository();
      authRepository.verifyPassword.mockReturnValueOnce(
        errAsync({ code: AuthErrorCode.INVALID_PASSWORD }),
      );
      const authService = createAuthService({ authRepository });

      const result = await authService.signInWithPassword('lea@example.com', 'secret');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_PASSWORD });
    });
  });

  describe('getSession', () => {
    it('returns the session kept on the device', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      expect((await authService.getSession())._unsafeUnwrap()).toEqual(SESSION);
    });

    it('returns null when nobody is signed in', async () => {
      const authRepository = createFakeRepository();
      authRepository.getSession.mockReturnValueOnce(okAsync(null));
      const authService = createAuthService({ authRepository });

      expect((await authService.getSession())._unsafeUnwrap()).toBeNull();
    });
  });

  describe('signOut', () => {
    it('signs out', async () => {
      const authRepository = createFakeRepository();
      const authService = createAuthService({ authRepository });

      expect((await authService.signOut()).isOk()).toBe(true);
      expect(authRepository.signOut).toHaveBeenCalled();
    });

    it('passes an offline error on', async () => {
      const authRepository = createFakeRepository();
      authRepository.signOut.mockReturnValueOnce(errAsync({ code: DomainErrorCode.OFFLINE }));
      const authService = createAuthService({ authRepository });

      expect((await authService.signOut())._unsafeUnwrapErr()).toEqual({
        code: DomainErrorCode.OFFLINE,
      });
    });
  });
});
