import { dehydrate, onlineManager, useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';

import { aSession, createAuthStateWrapper } from '../../utils/fakeServices';
import { useSession, useSignInWithPassword } from '@/state';
import {
  AuthErrorCode,
  DomainErrorCode,
  type AuthError,
  type AuthSession,
} from '@taftafgo/domain/types';

const PASSWORD_SIGN_IN = { email: 'taftafgo.app+alix@gmail.com', password: 'secret' };

const useSessionAndSignIn = () => ({
  queryClient: useQueryClient(),
  session: useSession(),
  signInWithPassword: useSignInWithPassword(),
});

describe('useSignInWithPassword', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('makes the new session the session of the app', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signInWithPassword.mockReturnValue(okAsync(aSession()));

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await waitFor(() => expect(result.current.session.data).toBeNull());
    await act(() => result.current.signInWithPassword.mutateAsync(PASSWORD_SIGN_IN));

    expect(authService.signInWithPassword).toHaveBeenCalledWith(
      PASSWORD_SIGN_IN.email,
      PASSWORD_SIGN_IN.password,
    );
    await waitFor(() => expect(result.current.session.data).toEqual(aSession()));
  });

  it('leaves nobody signed in when the password does not work', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signInWithPassword.mockReturnValue(
      errAsync({ code: AuthErrorCode.INVALID_PASSWORD }),
    );

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await act(async () => {
      result.current.signInWithPassword.mutate(PASSWORD_SIGN_IN);
    });

    await waitFor(() =>
      expect(result.current.signInWithPassword.error).toEqual({
        code: AuthErrorCode.INVALID_PASSWORD,
      }),
    );
    expect(result.current.session.data).toBeNull();
  });

  it('fails at once offline, rather than waiting for the network', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signInWithPassword.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await waitFor(() => expect(result.current.session.data).toBeNull());
    onlineManager.setOnline(false);
    await act(async () => {
      result.current.signInWithPassword.mutate(PASSWORD_SIGN_IN);
    });

    await waitFor(() =>
      expect(result.current.signInWithPassword.error).toEqual({ code: DomainErrorCode.OFFLINE }),
    );
  });

  it('never hands the password to the cache written on the phone', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signInWithPassword.mockReturnValue(
      new ResultAsync<AuthSession, AuthError>(new Promise(() => undefined)),
    );

    const { result } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await waitFor(() => expect(result.current.session.data).toBeNull());
    onlineManager.setOnline(false);
    await act(async () => {
      result.current.signInWithPassword.mutate(PASSWORD_SIGN_IN);
    });
    await waitFor(() => expect(result.current.signInWithPassword.isPending).toBe(true));

    expect(result.current.signInWithPassword.isPaused).toBe(false);
    expect(JSON.stringify(dehydrate(result.current.queryClient))).not.toContain(
      PASSWORD_SIGN_IN.password,
    );
  });

  it('forgets the password once the screen is gone', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signInWithPassword.mockReturnValue(okAsync(aSession()));

    const { result, unmount } = await renderHook(() => useSessionAndSignIn(), { wrapper });
    await act(() => result.current.signInWithPassword.mutateAsync(PASSWORD_SIGN_IN));
    const mutationCache = result.current.queryClient.getMutationCache();
    expect(mutationCache.getAll()).toHaveLength(1);
    await unmount();

    await waitFor(() => expect(mutationCache.getAll()).toHaveLength(0));
  });
});
