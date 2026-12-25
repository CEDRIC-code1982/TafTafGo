import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { Linking } from 'react-native';

import { aSession, createAuthStateWrapper } from '../../../../../utils/fakeServices';
import { PRIVACY_POLICY_URL } from '@/core/webPages';
import { useSignInViewModel } from '@/features/auth/screens/SignInScreen/hooks/useSignInViewModel';
import { SignInStatus, type SignInViewModel } from '@/features/auth/screens/SignInScreen/types';
import { FR } from '@/locales';
import {
  AuthErrorCode,
  DomainErrorCode,
  type AuthError,
  type AuthSession,
} from '@taftafgo/domain/types';

const renderViewModel = async () => {
  const { authService, wrapper } = createAuthStateWrapper();
  const { result } = await renderHook(() => useSignInViewModel(), { wrapper });

  return { authService, result };
};

describe('useSignInViewModel', () => {
  it('starts with an empty form', async () => {
    const { result } = await renderViewModel();

    expect(result.current).toEqual(
      expect.objectContaining({ status: SignInStatus.EDITING, email: '', emailError: undefined }),
    );
  });

  it('opens the privacy policy, and says when it could not', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const { result } = await renderViewModel();
    expect(result.current.privacyError).toBeUndefined();

    await act(async () => {
      result.current.onOpenPrivacyPolicy();
    });

    await waitFor(() => expect(result.current.privacyError).toBe(FR.privacy.openFailed));
    expect(openURL).toHaveBeenCalledWith(PRIVACY_POLICY_URL);
    openURL.mockRestore();
  });

  it('sends the link to the trimmed address, then says it is sent', async () => {
    const { authService, result } = await renderViewModel();

    await act(async () => {
      result.current.onChangeEmail(' lea@example.com ');
    });
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.status).toBe(SignInStatus.SENT));
    expect(authService.requestSignInLink).toHaveBeenCalledWith('lea@example.com');
  });

  it('is sending until the server answers', async () => {
    const { authService, result } = await renderViewModel();
    authService.requestSignInLink.mockReturnValue(
      new ResultAsync<void, AuthError>(new Promise(() => undefined)),
    );

    await act(async () => {
      result.current.onChangeEmail('lea@example.com');
    });
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.status).toBe(SignInStatus.SENDING));
  });

  it('checks the address when the field loses focus, without sending', async () => {
    const { authService, result } = await renderViewModel();

    await act(async () => {
      result.current.onChangeEmail('lea@');
    });
    await act(async () => {
      result.current.onBlurEmail();
    });

    await waitFor(() => expect(result.current.emailError).toBe(FR.signIn.emailInvalid));
    expect(authService.requestSignInLink).not.toHaveBeenCalled();
  });

  it('does not send an empty address', async () => {
    const { authService, result } = await renderViewModel();

    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.emailError).toBe(FR.signIn.emailRequired));
    expect(authService.requestSignInLink).not.toHaveBeenCalled();
  });

  it('shows an address the server refused under the field', async () => {
    const { authService, result } = await renderViewModel();
    authService.requestSignInLink.mockReturnValue(errAsync({ code: AuthErrorCode.INVALID_EMAIL }));

    await act(async () => {
      result.current.onChangeEmail('lea@example.com');
    });
    await act(async () => {
      result.current.onSubmit();
    });

    await waitFor(() => expect(result.current.emailError).toBe(FR.signIn.emailInvalid));
    expect(result.current.sendError).toBeUndefined();
    expect(result.current.status).toBe(SignInStatus.EDITING);
  });

  it('explains a failed sending, and forgets it once the address changes', async () => {
    const { authService, result } = await renderViewModel();
    authService.requestSignInLink.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(async () => {
      result.current.onChangeEmail('lea@example.com');
    });
    await act(async () => {
      result.current.onSubmit();
    });
    await waitFor(() => expect(result.current.sendError).toBe(FR.signIn.offline));

    await act(async () => {
      result.current.onChangeEmail('leo@example.com');
    });

    await waitFor(() => expect(result.current.sendError).toBeUndefined());
  });

  it('goes back to the form to change the address once the link is sent', async () => {
    const { result } = await renderViewModel();

    await act(async () => {
      result.current.onChangeEmail('lea@example.com');
    });
    await act(async () => {
      result.current.onSubmit();
    });
    await waitFor(() => expect(result.current.status).toBe(SignInStatus.SENT));

    await act(async () => {
      result.current.onChangeAddress();
    });

    await waitFor(() => expect(result.current.status).toBe(SignInStatus.EDITING));
    expect(result.current.email).toBe('lea@example.com');
  });

  describe('code of the e-mail', () => {
    const sendCode = async (result: { current: SignInViewModel }) => {
      await act(async () => {
        result.current.onChangeEmail('lea@example.com');
      });
      await act(async () => {
        result.current.onSubmit();
      });
      await waitFor(() => expect(result.current.status).toBe(SignInStatus.SENT));
    };

    it('signs in as soon as the code is complete, keeping only its digits', async () => {
      const { authService, result } = await renderViewModel();
      authService.signInWithEmailCode.mockReturnValue(okAsync(aSession()));
      await sendCode(result);

      await act(async () => {
        result.current.onChangeCode('012 345');
      });

      expect(result.current.code).toBe('012345');
      expect(authService.signInWithEmailCode).toHaveBeenCalledWith('lea@example.com', '012345');
    });

    it('waits for the whole code before signing in', async () => {
      const { authService, result } = await renderViewModel();
      await sendCode(result);

      await act(async () => {
        result.current.onChangeCode('0123');
      });

      expect(result.current.code).toBe('0123');
      expect(result.current.codeLength).toBe(6);
      expect(authService.signInWithEmailCode).not.toHaveBeenCalled();
    });

    it('is checking the code until the server answers', async () => {
      const { authService, result } = await renderViewModel();
      authService.signInWithEmailCode.mockReturnValue(
        new ResultAsync<AuthSession, AuthError>(new Promise(() => undefined)),
      );
      await sendCode(result);

      await act(async () => {
        result.current.onChangeCode('012345');
      });

      await waitFor(() => expect(result.current.status).toBe(SignInStatus.VERIFYING));
    });

    it('explains a refused code, and forgets it once the code changes', async () => {
      const { authService, result } = await renderViewModel();
      authService.signInWithEmailCode.mockReturnValue(
        errAsync({ code: AuthErrorCode.INVALID_CODE }),
      );
      await sendCode(result);

      await act(async () => {
        result.current.onChangeCode('0123');
      });
      await act(async () => {
        result.current.onVerify();
      });
      await waitFor(() => expect(result.current.codeError).toBe(FR.signIn.codeInvalid));
      expect(authService.signInWithEmailCode).toHaveBeenCalledWith('lea@example.com', '0123');
      expect(result.current.status).toBe(SignInStatus.SENT);

      await act(async () => {
        result.current.onChangeCode('01234');
      });

      await waitFor(() => expect(result.current.codeError).toBeUndefined());
    });

    it('forgets the code when going back to change the address', async () => {
      const { result } = await renderViewModel();
      await sendCode(result);
      await act(async () => {
        result.current.onChangeCode('0123');
      });

      await act(async () => {
        result.current.onChangeAddress();
      });

      await waitFor(() => expect(result.current.status).toBe(SignInStatus.EDITING));
      expect(result.current.code).toBe('');
    });
  });
});
