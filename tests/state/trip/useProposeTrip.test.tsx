import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aTripOverview } from '../../utils/tripFixtures';
import { useProposeTrip, useTrips } from '@/state';
import {
  toGroupId,
  toMoney,
  toTripId,
  TripErrorCode,
  type TripProposal,
} from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };
const TRIP_ID = toTripId('trip-1')._unsafeUnwrap();
const PROPOSAL: TripProposal = {
  groupId: toGroupId('group-1')._unsafeUnwrap(),
  date: aLocalDate('2026-12-18'),
  departureTime: '08:00',
  returnTime: '18:00',
  priceCents: toMoney(800)._unsafeUnwrap(),
  seats: 3,
};

const useTripsAndPropose = () => ({ trips: useTrips(PERIOD), propose: useProposeTrip() });

describe('useProposeTrip', () => {
  it('offers the car, then loads the trips again before it settles', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.proposeTrip.mockReturnValue(okAsync(TRIP_ID));

    const { result } = await renderHook(() => useTripsAndPropose(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([]));
    const myTrip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([myTrip]));
    let tripId: unknown;
    await act(async () => {
      tripId = await result.current.propose.mutateAsync(PROPOSAL);
    });

    expect(tripId).toBe(TRIP_ID);
    expect(tripService.proposeTrip).toHaveBeenCalledWith(PROPOSAL);
    // The trips were fetched again before the mutation resolved.
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.trips.data).toEqual([myTrip]));
  });

  it('exposes the refusal of the server and loads the trips again', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.proposeTrip.mockReturnValue(errAsync({ code: TripErrorCode.ALREADY_DRIVING }));

    const { result } = await renderHook(() => useTripsAndPropose(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([]));
    await act(async () => {
      result.current.propose.mutate(PROPOSAL);
    });

    await waitFor(() =>
      expect(result.current.propose.error).toEqual({ code: TripErrorCode.ALREADY_DRIVING }),
    );
    // The day may hold a trip offered from another device.
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
  });
});
