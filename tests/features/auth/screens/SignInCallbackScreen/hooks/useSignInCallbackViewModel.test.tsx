import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';

import { aSession, createAuthStateWrapper } from '../../../../../utils/fakeServices';
import { useSignInCallbackViewModel } from '@/features/auth/screens/SignInCallbackScreen/hooks/useSignInCallbackViewModel';
import { SignInCallbackStatus } from '@/features/auth/screens/SignInCallbackScreen/types';
import {
  AuthErrorCode,
  DomainErrorCode,
  type AuthError,
  type AuthSession,
} from '@taftafgo/domain/types';

describe('useSignInCallbackViewModel', () => {
  it('signs in with the code of the link, once', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.completeSignIn.mockReturnValue(
      new ResultAsync<AuthSession, AuthError>(new Promise(() => undefined)),
    );

    const { rerender, result } = await renderHook(
      (props: { code?: string }) => useSignInCallbackViewModel(props.code),
      { initialProps: { code: 'code-1' }, wrapper },
    );
    await rerender({ code: 'code-1' });

    expect(result.current.status).toBe(SignInCallbackStatus.PENDING);
    expect(authService.completeSignIn).toHaveBeenCalledTimes(1);
    expect(authService.completeSignIn).toHaveBeenCalledWith('code-1');
  });

  it('hands an empty code to the sign-in when the link carries none', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.completeSignIn.mockReturnValue(errAsync({ code: AuthErrorCode.INVALID_LINK }));

    const { result } = await renderHook(() => useSignInCallbackViewModel(undefined), { wrapper });

    await waitFor(() => expect(result.current.status).toBe(SignInCallbackStatus.INVALID_LINK));
    expect(authService.completeSignIn).toHaveBeenCalledWith('');
  });

  it.each([
    [DomainErrorCode.OFFLINE, SignInCallbackStatus.OFFLINE],
    [AuthErrorCode.INVALID_LINK, SignInCallbackStatus.INVALID_LINK],
    [DomainErrorCode.UNEXPECTED, SignInCallbackStatus.UNEXPECTED],
  ])('turns a %p failure into the %p status', async (code, status) => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.completeSignIn.mockReturnValue(errAsync({ code }));

    const { result } = await renderHook(() => useSignInCallbackViewModel('code-1'), { wrapper });

    await waitFor(() => expect(result.current.status).toBe(status));
  });

  it('tries the same code again on retry', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.completeSignIn.mockReturnValueOnce(errAsync({ code: DomainErrorCode.OFFLINE }));
    authService.completeSignIn.mockReturnValueOnce(okAsync(aSession()));
    const { result } = await renderHook(() => useSignInCallbackViewModel('code-1'), { wrapper });
    await waitFor(() => expect(result.current.status).toBe(SignInCallbackStatus.OFFLINE));

    await act(async () => {
      result.current.onRetry();
    });

    await waitFor(() => expect(result.current.status).toBe(SignInCallbackStatus.PENDING));
    expect(authService.completeSignIn).toHaveBeenCalledTimes(2);
    expect(authService.completeSignIn).toHaveBeenLastCalledWith('code-1');
  });
});
