import { useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import {
  aSession,
  createAccountStateWrapper,
  createAuthStateWrapper,
} from '../../utils/fakeServices';
import { useSession } from '@/state';

const CACHE_KEY = 'tanstack-query';

describe('useSession', () => {
  it('reads the session kept on the device', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.getSession.mockReturnValue(okAsync(aSession()));

    const { result } = await renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(aSession()));
  });

  it('reads null when nobody is signed in', async () => {
    const { wrapper } = createAuthStateWrapper();

    const { result } = await renderHook(() => useSession(), { wrapper });

    await waitFor(() => expect(result.current.data).toBeNull());
  });

  it('forgets everything about the account when its session is gone', async () => {
    const { authService, queryCacheStorage, wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(
      () => ({ session: useSession(), queryClient: useQueryClient() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.session.data).toEqual(aSession()));
    result.current.queryClient.setQueryData(['groups'], ['group-1']);
    queryCacheStorage.writeString(CACHE_KEY, 'an old cache');
    authService.getSession.mockReturnValue(okAsync(null));

    await act(() => result.current.session.refetch());

    await waitFor(() => expect(result.current.session.data).toBeNull());
    expect(result.current.queryClient.getQueryData(['groups'])).toBeUndefined();
    expect(queryCacheStorage.readString(CACHE_KEY)._unsafeUnwrap()).not.toBe('an old cache');
  });
});
