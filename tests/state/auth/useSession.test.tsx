import { useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import {
  aSession,
  createAccountStateWrapper,
  createAuthStateWrapper,
  createFakeAuthService,
  createFakeServices,
  createMemoryStorage,
  createStateWrapper,
} from '../../utils/fakeServices';
import { useSession } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

const CACHE_KEY = 'tanstack-query';

/** The persister writes the cache at most once a second. */
const CACHE_WRITE_TIMEOUT = { timeout: 3000 };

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

  it('forgets an account deleted elsewhere, even after a launch without network', async () => {
    const storage = createMemoryStorage();
    const authService = createFakeAuthService();
    const launchApp = () => {
      const services = createFakeServices({ today: jest.fn() }, storage, authService);

      return renderHook(() => ({ session: useSession(), queryClient: useQueryClient() }), {
        wrapper: createStateWrapper(services),
      });
    };
    const readCache = () => storage.readString(CACHE_KEY)._unsafeUnwrap();

    authService.getSession.mockReturnValue(okAsync(aSession()));
    const firstLaunch = await launchApp();
    await waitFor(() => expect(firstLaunch.result.current.session.data).toEqual(aSession()));
    firstLaunch.result.current.queryClient.setQueryData(['groups'], ['group-1']);
    await waitFor(() => expect(readCache()).toContain('group-1'), CACHE_WRITE_TIMEOUT);
    await firstLaunch.unmount();

    const cacheBefore = readCache();
    authService.getSession.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    const offlineLaunch = await launchApp();
    await waitFor(() => expect(offlineLaunch.result.current.session.status).toBe('error'));
    expect(offlineLaunch.result.current.session.data).toEqual(aSession());
    await waitFor(() => expect(readCache()).not.toBe(cacheBefore), CACHE_WRITE_TIMEOUT);
    await offlineLaunch.unmount();

    authService.getSession.mockReturnValue(okAsync(null));
    const lastLaunch = await launchApp();
    await waitFor(() => expect(lastLaunch.result.current.session.data).toBeNull());

    expect(lastLaunch.result.current.queryClient.getQueryData(['groups'])).toBeUndefined();
    await waitFor(() => expect(readCache() ?? '').not.toContain('group-1'), CACHE_WRITE_TIMEOUT);
  });
});
