import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { useCancelTrip, useOpenMonths, useTrips } from '@/state';
import { TripErrorCode } from '@taftafgo/domain/types';

const CLAIRE = aParticipant('claire', 'Claire').memberId;
const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };

const useTripsAndCancel = () => ({ trips: useTrips(PERIOD), cancel: useCancelTrip() });

describe('useCancelTrip', () => {
  it('cancels the trip, then loads the trips again before it settles', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.cancelTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => useTripsAndCancel(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    tripService.listTrips.mockReturnValue(okAsync([]));
    await act(() => result.current.cancel.mutateAsync({ tripId: trip.id, passengerIds: [CLAIRE] }));

    expect(tripService.cancelTrip).toHaveBeenCalledWith(trip.id, [CLAIRE]);
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.trips.data).toEqual([]));
  });

  it('loads the open months again, for the trips left to validate', async () => {
    const { settlementService, tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.cancelTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(
      () => ({ cancel: useCancelTrip(), openMonths: useOpenMonths() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.openMonths.isSuccess).toBe(true));
    await act(() => result.current.cancel.mutateAsync({ tripId: trip.id, passengerIds: [CLAIRE] }));

    await waitFor(() => expect(settlementService.listOpenMonths).toHaveBeenCalledTimes(2));
  });

  it('exposes the refusal of the server and loads the trips again', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.cancelTrip.mockReturnValue(errAsync({ code: TripErrorCode.TRIP_PAST }));

    const { result } = await renderHook(() => useTripsAndCancel(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    await act(async () => {
      result.current.cancel.mutate({ tripId: trip.id, passengerIds: [CLAIRE] });
    });

    await waitFor(() =>
      expect(result.current.cancel.error).toEqual({ code: TripErrorCode.TRIP_PAST }),
    );
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
  });
});
