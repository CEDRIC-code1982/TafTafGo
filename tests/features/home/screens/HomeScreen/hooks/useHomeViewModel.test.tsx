import { renderHook, waitFor } from '@testing-library/react-native';
import { err, ok } from 'neverthrow';

import {
  aLocalDate,
  createFakeServices,
  createStateWrapper,
} from '../../../../../utils/fakeServices';
import { useHomeViewModel } from '@/features/home/screens/HomeScreen/hooks/useHomeViewModel';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('useHomeViewModel', () => {
  it('is loading until the clock answers', async () => {
    const today = jest.fn(() => ok(aLocalDate('2026-12-18')));
    const wrapper = createStateWrapper(createFakeServices({ today }));

    const { result } = await renderHook(() => useHomeViewModel(), { wrapper });

    expect(result.current.state.status).toBe(ScreenStatus.LOADING);
    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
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
});
