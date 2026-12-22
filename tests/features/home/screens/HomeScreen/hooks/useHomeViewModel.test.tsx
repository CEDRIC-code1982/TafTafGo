import { act, renderHook, waitFor } from '@testing-library/react-native';
import { err, ok, ResultAsync } from 'neverthrow';

import {
  aLocalDate,
  createAuthStateWrapper,
  createFakeServices,
  createStateWrapper,
} from '../../../../../utils/fakeServices';
import { useHomeViewModel } from '@/features/home/screens/HomeScreen/hooks/useHomeViewModel';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, type AuthError } from '@taftafgo/domain/types';

describe('useHomeViewModel', () => {
  it('is loading until the clock answers', async () => {
    const today = jest.fn(() => ok(aLocalDate('2026-12-18')));
    const wrapper = createStateWrapper(createFakeServices({ today }));

    const statuses: string[] = [];

    // The async render may let the query settle before it returns: record every rendered status
    // instead of reading only the current one.
    const { result } = await renderHook(
      () => {
        const viewModel = useHomeViewModel();
        statuses.push(viewModel.state.status);

        return viewModel;
      },
      { wrapper },
    );

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
    expect(statuses[0]).toBe(ScreenStatus.LOADING);
  });

  it('hands the view the day label of today in the device time zone', async () => {
    const today = jest.fn(() => ok(aLocalDate('2026-12-18')));
    const wrapper = createStateWrapper(createFakeServices({ today }));

    const { result } = await renderHook(() => useHomeViewModel(), { wrapper });

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: ScreenStatus.READY,
        data: { dayLabel: 'Vendredi 18 décembre' },
      }),
    );
    expect(today).toHaveBeenCalledWith(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('hands the view the error of the clock port, with a retry', async () => {
    const today = jest.fn(() => err({ code: DomainErrorCode.OFFLINE }));
    const wrapper = createStateWrapper(createFakeServices({ today }));

    const { result } = await renderHook(() => useHomeViewModel(), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
    expect(result.current.state).toEqual(
      expect.objectContaining({ error: { code: DomainErrorCode.OFFLINE }, cache: null }),
    );
  });

  it('signs out, and says so while it lasts', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.signOut.mockReturnValue(
      new ResultAsync<void, AuthError>(new Promise(() => undefined)),
    );
    const { result } = await renderHook(() => useHomeViewModel(), { wrapper });
    expect(result.current.isSigningOut).toBe(false);

    await act(async () => {
      result.current.onSignOut();
    });

    await waitFor(() => expect(result.current.isSigningOut).toBe(true));
    expect(authService.signOut).toHaveBeenCalled();
  });
});
