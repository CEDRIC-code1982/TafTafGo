import { useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aSession, createAuthStateWrapper } from '../../utils/fakeServices';
import { useSession, useSignOut } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

const useSessionAndSignOut = () => ({
  session: useSession(),
  signOut: useSignOut(),
  queryClient: useQueryClient(),
});

describe('useSignOut', () => {
  it('forgets the session and every cached query', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.getSession.mockReturnValue(okAsync(aSession()));

    const { result } = await renderHook(() => useSessionAndSignOut(), { wrapper });
    await waitFor(() => expect(result.current.session.data).toEqual(aSession()));
    result.current.queryClient.setQueryData(['groups'], ['group-1']);
    result.current.queryClient.getMutationCache().build(result.current.queryClient, {
      mutationKey: ['createGroup'],
    });

    await act(() => result.current.signOut.mutateAsync());

    expect(authService.signOut).toHaveBeenCalled();
    expect(result.current.queryClient.getQueryData(['groups'])).toBeUndefined();
    expect(
      result.current.queryClient.getMutationCache().findAll({ mutationKey: ['createGroup'] }),
    ).toEqual([]);
    await waitFor(() => expect(result.current.session.data).toBeNull());
  });

  it('keeps the session when signing out fails', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.getSession.mockReturnValue(okAsync(aSession()));
    authService.signOut.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    const { result } = await renderHook(() => useSessionAndSignOut(), { wrapper });
    await waitFor(() => expect(result.current.session.data).toEqual(aSession()));
    await act(async () => {
      result.current.signOut.mutate();
    });

    await waitFor(() => expect(result.current.signOut.isError).toBe(true));
    expect(result.current.session.data).toEqual(aSession());
  });
});
