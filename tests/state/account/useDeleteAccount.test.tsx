import { useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aSession, createAccountStateWrapper } from '../../utils/fakeServices';
import { useDeleteAccount, useSession } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

const CACHE_KEY = 'tanstack-query';

const renderDeletion = async (state: ReturnType<typeof createAccountStateWrapper>) => {
  const onDeleted = jest.fn();
  const { result } = await renderHook(
    () => ({
      session: useSession(),
      deleteAccount: useDeleteAccount({ onDeleted }),
      queryClient: useQueryClient(),
    }),
    { wrapper: state.wrapper },
  );
  await waitFor(() => expect(result.current.session.data).toEqual(aSession()));

  return { onDeleted, result };
};

describe('useDeleteAccount', () => {
  it('deletes the account, then forgets it on the phone', async () => {
    const state = createAccountStateWrapper();
    const { onDeleted, result } = await renderDeletion(state);
    result.current.queryClient.setQueryData(['groups'], ['group-1']);
    state.queryCacheStorage.writeString(CACHE_KEY, 'an old cache');

    await act(() => result.current.deleteAccount.mutateAsync());

    expect(state.accountService.deleteMyAccount).toHaveBeenCalledTimes(1);
    expect(state.notificationService.forgetPhone).toHaveBeenCalledTimes(1);
    expect(state.authService.signOut).toHaveBeenCalledTimes(1);
    expect(result.current.queryClient.getQueryData(['groups'])).toBeUndefined();
    expect(state.queryCacheStorage.readString(CACHE_KEY)._unsafeUnwrap()).not.toBe('an old cache');
    await waitFor(() => expect(result.current.session.data).toBeNull());
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('forgets the account even when the server refuses to close its session', async () => {
    const state = createAccountStateWrapper();
    state.authService.signOut.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));
    const { onDeleted, result } = await renderDeletion(state);

    await act(() => result.current.deleteAccount.mutateAsync());

    await waitFor(() => expect(result.current.session.data).toBeNull());
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('stays signed in, with everything it knows, when the deletion fails', async () => {
    const state = createAccountStateWrapper();
    state.accountService.deleteMyAccount.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    const { onDeleted, result } = await renderDeletion(state);
    result.current.queryClient.setQueryData(['groups'], ['group-1']);

    await act(async () => {
      result.current.deleteAccount.mutate();
    });

    await waitFor(() => expect(result.current.deleteAccount.isError).toBe(true));
    expect(state.notificationService.forgetPhone).not.toHaveBeenCalled();
    expect(state.authService.signOut).not.toHaveBeenCalled();
    expect(result.current.session.data).toEqual(aSession());
    expect(result.current.queryClient.getQueryData(['groups'])).toEqual(['group-1']);
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('forgets the account when the failure comes from a session that no longer exists', async () => {
    const state = createAccountStateWrapper();
    state.accountService.deleteMyAccount.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    const { onDeleted, result } = await renderDeletion(state);
    result.current.queryClient.setQueryData(['groups'], ['group-1']);
    state.authService.getSession.mockReturnValue(okAsync(null));

    await act(async () => {
      result.current.deleteAccount.mutate();
    });

    await waitFor(() => expect(result.current.session.data).toBeNull());
    expect(result.current.queryClient.getQueryData(['groups'])).toBeUndefined();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('succeeds when the first answer was lost and the deletion is asked again', async () => {
    const state = createAccountStateWrapper();
    state.accountService.deleteMyAccount
      .mockReturnValueOnce(errAsync({ code: DomainErrorCode.OFFLINE }))
      .mockReturnValueOnce(okAsync(undefined));
    const { onDeleted, result } = await renderDeletion(state);

    await act(async () => {
      result.current.deleteAccount.mutate();
    });
    await waitFor(() => expect(result.current.deleteAccount.isError).toBe(true));
    await act(() => result.current.deleteAccount.mutateAsync());

    expect(onDeleted).toHaveBeenCalledTimes(1);
  });
});
