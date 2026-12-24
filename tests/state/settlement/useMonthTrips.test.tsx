import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aMonth, aMonthTrips, anOpenMonth } from '../../utils/settlementFixtures';
import { useMonthTrips } from '@/state';
import { DomainErrorCode, type LocalMonth } from '@taftafgo/domain/types';

const { groupId, month: DECEMBER } = anOpenMonth();
const NOVEMBER = aMonth('2026-11-01');

describe('useMonthTrips', () => {
  it('loads my trips of the month of the group', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useMonthTrips(groupId, DECEMBER), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(aMonthTrips()));
    expect(settlementService.getMonthTrips).toHaveBeenCalledWith(groupId, DECEMBER);
  });

  it('keeps each month apart', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    const novemberTrips = aMonthTrips({ passengerTripCount: 0, trips: [] });

    const { result, rerender } = await renderHook(
      (props: { month: LocalMonth }) => useMonthTrips(groupId, props.month),
      { initialProps: { month: DECEMBER }, wrapper },
    );
    await waitFor(() => expect(result.current.data).toEqual(aMonthTrips()));
    settlementService.getMonthTrips.mockReturnValue(okAsync(novemberTrips));
    await rerender({ month: NOVEMBER });

    await waitFor(() => expect(result.current.data).toEqual(novemberTrips));
    expect(settlementService.getMonthTrips).toHaveBeenLastCalledWith(groupId, NOVEMBER);
  });

  it('exposes the error of the service', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.getMonthTrips.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useMonthTrips(groupId, DECEMBER), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
