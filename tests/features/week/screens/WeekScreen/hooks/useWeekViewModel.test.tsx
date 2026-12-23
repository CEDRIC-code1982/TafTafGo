import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { BEFORE_DEPARTURE, setDeviceTime } from '../../../../../utils/deviceTime';
import { aLocalDate, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useWeekViewModel } from '@/features/week/screens/WeekScreen/hooks/useWeekViewModel';
import type { WeekViewModel } from '@/features/week/screens/WeekScreen/types';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { DayStatus, DomainErrorCode, WorkWeekId } from '@taftafgo/domain/types';
import type { DayPlan, TypicalWeek } from '@taftafgo/domain/types';

const FRIDAY_PLAN: DayPlan = {
  date: aLocalDate('2026-12-18'),
  status: DayStatus.DRIVER,
  isException: false,
};
const TYPICAL_WEEK: TypicalWeek = [DayStatus.DRIVER, null, null, null, null];

const readDates = (viewModel: WeekViewModel) =>
  viewModel.state.status === ScreenStatus.READY ? viewModel.state.data.map((day) => day.date) : [];

beforeEach(() => {
  setDeviceTime(BEFORE_DEPARTURE);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useWeekViewModel', () => {
  it('opens on this week, with what is planned each day', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    weekService.listDayPlans.mockReturnValue(okAsync([FRIDAY_PLAN]));

    const { result } = await renderHook(() => useWeekViewModel(), { wrapper });

    await waitFor(() => expect(readDates(result.current)).toHaveLength(5));
    expect(readDates(result.current)[0]).toBe('2026-12-14');
    expect(result.current.rangeLabel).toBe('Du 14 au 18 décembre');
    expect(result.current.weeks.find((week) => week.isSelected)?.id).toBe(WorkWeekId.CURRENT);
    expect(result.current.state).toMatchObject({
      data: expect.arrayContaining([
        expect.objectContaining({ date: '2026-12-18', detail: FR.week.notProposed }),
      ]),
    });
  });

  it('shows the next week once picked', async () => {
    const { wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(() => useWeekViewModel(), { wrapper });
    await waitFor(() => expect(readDates(result.current)).toHaveLength(5));

    await act(() => result.current.onSelectWeek(WorkWeekId.NEXT));

    expect(readDates(result.current)[0]).toBe('2026-12-21');
    expect(result.current.rangeLabel).toBe('Du 21 au 25 décembre');
  });

  it('opens on the next week on a weekend', async () => {
    const { wrapper } = createAccountStateWrapper('2026-12-19');

    const { result } = await renderHook(() => useWeekViewModel(), { wrapper });

    await waitFor(() => expect(readDates(result.current)[0]).toBe('2026-12-21'));
    expect(result.current.weeks).toHaveLength(2);
  });

  it('invites to create the typical week, then to change it', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(() => useWeekViewModel(), { wrapper });
    await waitFor(() => expect(result.current.typicalWeekLabel).toBe('Créer ma semaine type'));

    weekService.getTypicalWeek.mockReturnValue(okAsync(TYPICAL_WEEK));
    await act(() => result.current.onRefresh());

    await waitFor(() => expect(result.current.typicalWeekLabel).toBe('Modifier ma semaine type'));
    await waitFor(() => expect(result.current.isRefreshing).toBe(false));
  });

  it('keeps the days on screen when a refresh fails', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(() => useWeekViewModel(), { wrapper });
    await waitFor(() => expect(readDates(result.current)).toHaveLength(5));

    tripService.listTrips.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    await act(() => result.current.onRefresh());

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
    expect(result.current.state).toMatchObject({
      cache: { data: expect.arrayContaining([expect.objectContaining({ date: '2026-12-14' })]) },
    });
  });
});
