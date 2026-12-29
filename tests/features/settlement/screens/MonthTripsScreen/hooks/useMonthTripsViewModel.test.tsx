import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aMonthTrips, anOpenMonth } from '../../../../../utils/settlementFixtures';
import { toMonthTripsContent } from '@/features/settlement/screens/MonthTripsScreen/helper';
import { useMonthTripsViewModel } from '@/features/settlement/screens/MonthTripsScreen/hooks/useMonthTripsViewModel';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

const { groupId, month } = anOpenMonth();

describe('useMonthTripsViewModel', () => {
  it('names the month from the start, then hands its trips over', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(() => useMonthTripsViewModel(groupId, month), { wrapper });

    expect(result.current.title).toBe(FR.monthTrips.title('de décembre'));
    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: ScreenStatus.READY,
        data: toMonthTripsContent(aMonthTrips(), aLocalDate('2026-12-18')),
      }),
    );
    expect(settlementService.getMonthTrips).toHaveBeenCalledWith(groupId, month);
  });

  it('names the year of a month of another year', async () => {
    const { wrapper } = createAccountStateWrapper('2027-01-04');
    const { result } = await renderHook(() => useMonthTripsViewModel(groupId, month), { wrapper });

    await waitFor(() => expect(result.current.title).toBe(FR.monthTrips.title('de décembre 2026')));
  });

  it('is empty without any trip', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.getMonthTrips.mockReturnValue(okAsync(aMonthTrips({ trips: [] })));
    const { result } = await renderHook(() => useMonthTripsViewModel(groupId, month), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.EMPTY));
  });

  it('shows the trips once a new attempt succeeds', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.getMonthTrips.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    const { result } = await renderHook(() => useMonthTripsViewModel(groupId, month), { wrapper });
    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));

    settlementService.getMonthTrips.mockReturnValue(okAsync(aMonthTrips()));
    await act(async () => {
      if (result.current.state.status === ScreenStatus.ERROR) {
        result.current.state.retry();
      }
    });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
  });
});
