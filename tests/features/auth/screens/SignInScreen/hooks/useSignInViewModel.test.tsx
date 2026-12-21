import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, ResultAsync } from 'neverthrow';

import { createAuthStateWrapper } from '../../../../../utils/fakeServices';
import { useSignInViewModel } from '@/features/auth/screens/SignInScreen/hooks/useSignInViewModel';
import { SignInStatus } from '@/features/auth/screens/SignInScreen/types';
import { FR } from '@/locales';
import { AuthErrorCode, DomainErrorCode, type AuthError } from '@taftafgo/domain/types';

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
});
