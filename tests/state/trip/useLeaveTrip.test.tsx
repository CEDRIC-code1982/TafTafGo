import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { useLeaveTrip, useTrips } from '@/state';
import { TripErrorCode } from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };

const useTripsAndLeave = () => ({ trips: useTrips(PERIOD), leave: useLeaveTrip() });

describe('useLeaveTrip', () => {
  it('gives up the seat, then loads the trips again before it settles', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const boarded = aTripOverview({
      passengers: [aParticipant('me', 'Ana', true)],
      freeSeats: 2,
      isMeAboard: true,
    });
    const left = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([boarded]));
    tripService.leaveTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => useTripsAndLeave(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([boarded]));
    tripService.listTrips.mockReturnValue(okAsync([left]));
    await act(() => result.current.leave.mutateAsync(boarded.id));

    expect(tripService.leaveTrip).toHaveBeenCalledWith(boarded.id);
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.trips.data).toEqual([left]));
  });

  it('exposes the domain error and loads the trips again', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.leaveTrip.mockReturnValue(errAsync({ code: TripErrorCode.TRIP_PAST }));

    const { result } = await renderHook(() => useTripsAndLeave(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    await act(async () => {
      result.current.leave.mutate(trip.id);
    });

    await waitFor(() =>
      expect(result.current.leave.error).toEqual({ code: TripErrorCode.TRIP_PAST }),
    );
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
  });
});
