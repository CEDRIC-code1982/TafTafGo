import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { useTrips, useUpdateTrip } from '@/state';
import { TripErrorCode, type TripTerms } from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };
const TERMS: TripTerms = {
  departureTime: '08:30',
  returnTime: '17:30',
  priceCents: aMoney(800),
  seats: 2,
};

const useTripsAndUpdate = () => ({ trips: useTrips(PERIOD), update: useUpdateTrip() });

describe('useUpdateTrip', () => {
  it('changes the trip, then loads the trips again before it settles', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview({ driver: aParticipant('me', 'Sam', true), isMeAboard: true });
    const changedTrip = { ...trip, ...TERMS };
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.updateTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => useTripsAndUpdate(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    tripService.listTrips.mockReturnValue(okAsync([changedTrip]));
    await act(() => result.current.update.mutateAsync({ tripId: trip.id, terms: TERMS }));

    expect(tripService.updateTrip).toHaveBeenCalledWith(trip.id, TERMS);
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.trips.data).toEqual([changedTrip]));
  });

  it('exposes the refusal of the server and loads the trips again', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.updateTrip.mockReturnValue(errAsync({ code: TripErrorCode.PRICE_LOCKED }));

    const { result } = await renderHook(() => useTripsAndUpdate(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    await act(async () => {
      result.current.update.mutate({ tripId: trip.id, terms: TERMS });
    });

    await waitFor(() =>
      expect(result.current.update.error).toEqual({ code: TripErrorCode.PRICE_LOCKED }),
    );
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
  });
});
