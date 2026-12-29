import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createAuthRepository } from '@/services/data/auth';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import { AuthErrorCode, DomainErrorCode } from '@taftafgo/domain/types';

const REDIRECT_URL = 'taftafgo://auth/callback';
const USER = { id: 'user-1', email: 'lea@example.com' };

const createRepository = () => {
  const supabaseService = createFakeSupabaseService();

  return {
    supabaseService,
    authRepository: createAuthRepository({ supabaseService, redirectUrl: REDIRECT_URL }),
  };
};

describe('authRepository', () => {
  describe('sendSignInLink', () => {
    it('asks for a link leading back to the app', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.sendEmailLink.mockReturnValue(okAsync(undefined));

      const result = await authRepository.sendSignInLink('lea@example.com');

      expect(result.isOk()).toBe(true);
      expect(supabaseService.sendEmailLink).toHaveBeenCalledWith('lea@example.com', REDIRECT_URL);
    });

    it.each([
      ['over_email_send_rate_limit', AuthErrorCode.TOO_MANY_REQUESTS],
      ['over_request_rate_limit', AuthErrorCode.TOO_MANY_REQUESTS],
      ['email_address_invalid', AuthErrorCode.INVALID_EMAIL],
      ['signup_disabled', DomainErrorCode.UNEXPECTED],
    ])('translates %p into %p', async (code, expected) => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.sendEmailLink.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code, message: '' }),
      );

      const result = await authRepository.sendSignInLink('lea@example.com');

      expect(result._unsafeUnwrapErr()).toEqual({ code: expected });
    });

    it('reads an error without code as unexpected', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.sendEmailLink.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, message: 'Unknown' }),
      );

      const result = await authRepository.sendSignInLink('lea@example.com');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });

    it('reads a network error as offline', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.sendEmailLink.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'failed' }),
      );

      const result = await authRepository.sendSignInLink('lea@example.com');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });
  });

  describe('completeSignIn', () => {
    it('returns the session of the account', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.exchangeAuthCode.mockReturnValue(okAsync(USER));

      const result = await authRepository.completeSignIn('code-1');

      expect(supabaseService.exchangeAuthCode).toHaveBeenCalledWith('code-1');
      expect(result._unsafeUnwrap()).toEqual({ userId: 'user-1', email: 'lea@example.com' });
    });

    it.each([
      'otp_expired',
      'flow_state_expired',
      'flow_state_not_found',
      'bad_code_verifier',
      'pkce_code_verifier_not_found',
    ])('reads %p as an invalid link', async (code) => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.exchangeAuthCode.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code, message: '' }),
      );

      const result = await authRepository.completeSignIn('code-1');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_LINK });
    });

    it.each([{ id: 'user-1' }, { id: '', email: 'lea@example.com' }])(
      'refuses an account the app cannot use: %p',
      async (user) => {
        const { supabaseService, authRepository } = createRepository();
        supabaseService.exchangeAuthCode.mockReturnValue(okAsync(user));

        const result = await authRepository.completeSignIn('code-1');

        expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      },
    );
  });

  describe('verifyEmailCode', () => {
    it('returns the session of the account', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.verifyEmailOtp.mockReturnValue(okAsync(USER));

      const result = await authRepository.verifyEmailCode('lea@example.com', '012345');

      expect(supabaseService.verifyEmailOtp).toHaveBeenCalledWith('lea@example.com', '012345');
      expect(result._unsafeUnwrap()).toEqual({ userId: 'user-1', email: 'lea@example.com' });
    });

    it('reads a wrong, expired or used code as an invalid code', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.verifyEmailOtp.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'otp_expired', message: '' }),
      );

      const result = await authRepository.verifyEmailCode('lea@example.com', '012345');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.INVALID_CODE });
    });

    it('reads too many attempts as such', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.verifyEmailOtp.mockReturnValue(
        errAsync({
          kind: SupabaseErrorKind.DATABASE,
          code: 'over_request_rate_limit',
          message: '',
        }),
      );

      const result = await authRepository.verifyEmailCode('lea@example.com', '012345');

      expect(result._unsafeUnwrapErr()).toEqual({ code: AuthErrorCode.TOO_MANY_REQUESTS });
    });

    it('reads a network failure as offline', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.verifyEmailOtp.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'Network request failed' }),
      );

      const result = await authRepository.verifyEmailCode('lea@example.com', '012345');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });
  });

  describe('verifyPassword', () => {
    it('returns the session of the account', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.signInWithPassword.mockReturnValue(okAsync(USER));

      const result = await authRepository.verifyPassword('lea@example.com', 'secret');

      expect(supabaseService.signInWithPassword).toHaveBeenCalledWith('lea@example.com', 'secret');
      expect(result._unsafeUnwrap()).toEqual({ userId: 'user-1', email: 'lea@example.com' });
    });

    it.each([
      ['invalid_credentials', AuthErrorCode.INVALID_PASSWORD],
      ['over_request_rate_limit', AuthErrorCode.TOO_MANY_REQUESTS],
    ])('translates %p into %p', async (code, expected) => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.signInWithPassword.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.DATABASE, code, message: '' }),
      );

      const result = await authRepository.verifyPassword('lea@example.com', 'secret');

      expect(result._unsafeUnwrapErr()).toEqual({ code: expected });
    });

    it('reads a network failure as offline', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.signInWithPassword.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'Network request failed' }),
      );

      const result = await authRepository.verifyPassword('lea@example.com', 'secret');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });
  });

  describe('getSession', () => {
    it('returns the session kept on the device', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.getCurrentUser.mockReturnValue(okAsync(USER));

      const result = await authRepository.getSession();

      expect(result._unsafeUnwrap()).toEqual({ userId: 'user-1', email: 'lea@example.com' });
    });

    it('returns null when nobody is signed in', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.getCurrentUser.mockReturnValue(okAsync(null));

      expect((await authRepository.getSession())._unsafeUnwrap()).toBeNull();
    });

    it('reads a failed refresh offline as offline', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.getCurrentUser.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'failed' }),
      );

      const result = await authRepository.getSession();

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });
  });

  describe('signOut', () => {
    it('signs out', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.signOut.mockReturnValue(okAsync(undefined));

      expect((await authRepository.signOut()).isOk()).toBe(true);
    });

    it('translates an error', async () => {
      const { supabaseService, authRepository } = createRepository();
      supabaseService.signOut.mockReturnValue(
        errAsync({ kind: SupabaseErrorKind.NETWORK, message: 'failed' }),
      );

      expect((await authRepository.signOut())._unsafeUnwrapErr()).toEqual({
        code: DomainErrorCode.OFFLINE,
      });
    });
  });
});
