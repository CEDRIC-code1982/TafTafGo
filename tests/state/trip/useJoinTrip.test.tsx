import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { useJoinTrip, useTrips } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };

const useTripsAndJoin = () => ({ trips: useTrips(PERIOD), join: useJoinTrip() });

describe('useJoinTrip', () => {
  it('takes the seat, then loads the trips again before it settles', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.joinTrip.mockReturnValue(okAsync(undefined));
    const boarded = {
      ...trip,
      passengers: [aParticipant('me', 'Ana', true)],
      freeSeats: 2,
      isMeAboard: true,
    };

    const { result } = await renderHook(() => useTripsAndJoin(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    tripService.listTrips.mockReturnValue(okAsync([boarded]));
    await act(() =>
      result.current.join.mutateAsync({ tripId: trip.id, priceCents: trip.priceCents }),
    );

    expect(tripService.joinTrip).toHaveBeenCalledWith(trip.id, trip.priceCents);
    // The trips were fetched again before the mutation resolved.
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.trips.data).toEqual([boarded]));
  });

  it('exposes the domain error and loads the trips again, so that a full car shows it', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.joinTrip.mockReturnValue(errAsync({ code: DomainErrorCode.TRIP_FULL }));

    const { result } = await renderHook(() => useTripsAndJoin(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    await act(async () => {
      result.current.join.mutate({ tripId: trip.id, priceCents: trip.priceCents });
    });

    await waitFor(() =>
      expect(result.current.join.error).toEqual({ code: DomainErrorCode.TRIP_FULL }),
    );
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
  });
});
