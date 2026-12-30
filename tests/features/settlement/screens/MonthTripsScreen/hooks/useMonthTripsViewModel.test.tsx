import { useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aMonthTrips, anOpenMonth } from '../../../../../utils/settlementFixtures';
import { toMonthTripsContent } from '@/features/settlement/screens/MonthTripsScreen/helper';
import { useMonthTripsViewModel } from '@/features/settlement/screens/MonthTripsScreen/hooks/useMonthTripsViewModel';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, type StatementError } from '@taftafgo/domain/types';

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

  it('offers the statement once it is known that it can be created', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    let answer: (value: Result<boolean, StatementError>) => void = () => undefined;
    statementService.canCreateStatement.mockReturnValue(
      new ResultAsync(
        new Promise<Result<boolean, StatementError>>((resolve) => {
          answer = resolve;
        }),
      ),
    );
    const { result } = await renderHook(() => useMonthTripsViewModel(groupId, month), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
    expect(result.current.canCreateStatement).toBe(false);
    await act(async () => {
      answer(ok(true));
    });

    await waitFor(() => expect(result.current.canCreateStatement).toBe(true));
    expect(statementService.canCreateStatement).toHaveBeenCalledWith(groupId, month);
  });

  it('offers no statement when the month has none yet', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.canCreateStatement.mockReturnValue(okAsync(false));
    const { result } = await renderHook(() => useMonthTripsViewModel(groupId, month), { wrapper });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
    expect(result.current.canCreateStatement).toBe(false);
  });

  it('withdraws the statement when a new check fails, and leaves the trips there', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.canCreateStatement.mockReturnValue(okAsync(true));
    const { result } = await renderHook(
      () => ({
        queryClient: useQueryClient(),
        viewModel: useMonthTripsViewModel(groupId, month),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.viewModel.canCreateStatement).toBe(true));

    statementService.canCreateStatement.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    await act(() => result.current.queryClient.invalidateQueries({ queryKey: ['closedMonths'] }));

    await waitFor(() => expect(result.current.viewModel.canCreateStatement).toBe(false));
    expect(result.current.viewModel.state.status).toBe(ScreenStatus.READY);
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

  it('offers the statement again with the trips once a new attempt succeeds', async () => {
    const { settlementService, statementService, wrapper } = createAccountStateWrapper();
    settlementService.getMonthTrips.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    statementService.canCreateStatement.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    const { result } = await renderHook(() => useMonthTripsViewModel(groupId, month), { wrapper });
    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));

    settlementService.getMonthTrips.mockReturnValue(okAsync(aMonthTrips()));
    statementService.canCreateStatement.mockReturnValue(okAsync(true));
    await act(async () => {
      if (result.current.state.status === ScreenStatus.ERROR) {
        result.current.state.retry();
      }
    });

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
    await waitFor(() => expect(result.current.canCreateStatement).toBe(true));
  });
});
