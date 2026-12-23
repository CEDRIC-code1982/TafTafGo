import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aTripOverview } from '../../utils/tripFixtures';
import { useTrips } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };

describe('useTrips', () => {
  it('gives the trips of the period', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trips = [aTripOverview()];
    tripService.listTrips.mockReturnValue(okAsync(trips));

    const { result } = await renderHook(() => useTrips(PERIOD), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(trips));
    expect(tripService.listTrips).toHaveBeenCalledWith(PERIOD.from, PERIOD.to);
  });

  it('waits for a period before it asks for trips', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useTrips(undefined), { wrapper });

    expect(result.current.data).toBeUndefined();
    expect(tripService.listTrips).not.toHaveBeenCalled();
  });

  it('exposes the domain error', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listTrips.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useTrips(PERIOD), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
