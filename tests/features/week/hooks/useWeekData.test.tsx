import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../../utils/fakeServices';
import { aTripOverview } from '../../../utils/tripFixtures';
import { useWeekData } from '@/features/week/hooks/useWeekData';
import { ScreenStatus } from '@/types/screenState';
import { DayStatus, DomainErrorCode, WorkWeekId } from '@taftafgo/domain/types';

const DAY_PLAN = {
  date: aLocalDate('2026-12-18'),
  status: DayStatus.PASSENGER,
  isException: false,
};

describe('useWeekData', () => {
  it('keeps loading until both the trips and the plans are there', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listTrips.mockReturnValue(ResultAsync.fromSafePromise(new Promise(() => {})));

    const { result } = await renderHook(() => useWeekData(), { wrapper });

    await waitFor(() => expect(tripService.listTrips).toHaveBeenCalled());
    expect(result.current.weeks).toHaveLength(2);
    expect(result.current.state.status).toBe(ScreenStatus.LOADING);
  });

  it('reads the trips and the plans of this week and the next at once', async () => {
    const { tripService, weekService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    weekService.listDayPlans.mockReturnValue(okAsync([DAY_PLAN]));

    const { result } = await renderHook(() => useWeekData(), { wrapper });

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: ScreenStatus.READY,
        data: { trips: [trip], dayPlans: [DAY_PLAN] },
      }),
    );
    expect(result.current.today).toBe('2026-12-18');
    expect(result.current.trips).toEqual([trip]);
    expect(result.current.weeks.map((week) => week.id)).toEqual([
      WorkWeekId.CURRENT,
      WorkWeekId.NEXT,
    ]);
    expect(tripService.listTrips).toHaveBeenCalledWith('2026-12-14', '2026-12-25');
    expect(weekService.listDayPlans).toHaveBeenCalledWith('2026-12-14', '2026-12-25');
  });

  it('fails when the plans cannot load', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    weekService.listDayPlans.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    const { result } = await renderHook(() => useWeekData(), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
    expect(result.current.state).toMatchObject({ error: { code: DomainErrorCode.UNEXPECTED } });
  });

  it('loads the trips and the plans again', async () => {
    const { tripService, weekService, wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(() => useWeekData(), { wrapper });
    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
    tripService.listTrips.mockClear();
    weekService.listDayPlans.mockClear();

    await act(() => result.current.refetch());

    expect(tripService.listTrips).toHaveBeenCalledTimes(1);
    expect(weekService.listDayPlans).toHaveBeenCalledTimes(1);
  });
});
