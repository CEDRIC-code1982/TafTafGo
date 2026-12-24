import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { anOpenMonth } from '../../utils/settlementFixtures';
import { aMoney, aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { useMonthTrips, useOpenMonths, useTrips, useValidateTrip } from '@/state';
import { TripErrorCode } from '@taftafgo/domain/types';

const CLAIRE = aParticipant('claire', 'Claire');
const PERIOD = { from: aLocalDate('2026-12-18'), to: aLocalDate('2026-12-18') };

const useTripsAndValidate = () => ({ trips: useTrips(PERIOD), validate: useValidateTrip() });

describe('useValidateTrip', () => {
  it('validates the trip, then loads the booked amounts before it settles', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview({ passengers: [CLAIRE] });
    const validated = aTripOverview({
      passengers: [CLAIRE],
      validation: {
        validatedAt: '2026-12-18T07:41:12.345678+00:00',
        passengerShareCents: aMoney(400),
        driverShareCents: aMoney(400),
      },
    });
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.validateTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => useTripsAndValidate(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    tripService.listTrips.mockReturnValue(okAsync([validated]));
    await act(() => result.current.validate.mutateAsync({ trip, aboardIds: [CLAIRE.memberId] }));

    expect(tripService.validateTrip).toHaveBeenCalledWith(trip, [CLAIRE.memberId]);
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.trips.data).toEqual([validated]));
  });

  it('loads the open months again, for the balance that the trip changes', async () => {
    const { settlementService, tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview({ passengers: [CLAIRE] });
    tripService.validateTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(
      () => ({ openMonths: useOpenMonths(), validate: useValidateTrip() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.openMonths.isSuccess).toBe(true));
    await act(() => result.current.validate.mutateAsync({ trip, aboardIds: [CLAIRE.memberId] }));

    await waitFor(() => expect(settlementService.listOpenMonths).toHaveBeenCalledTimes(2));
  });

  it('loads my trips of the month again, where the trip now appears', async () => {
    const { settlementService, tripService, wrapper } = createAccountStateWrapper();
    const { groupId, month } = anOpenMonth();
    const trip = aTripOverview({ passengers: [CLAIRE] });
    tripService.validateTrip.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(
      () => ({ monthTrips: useMonthTrips(groupId, month), validate: useValidateTrip() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.monthTrips.isSuccess).toBe(true));
    await act(() => result.current.validate.mutateAsync({ trip, aboardIds: [CLAIRE.memberId] }));

    await waitFor(() => expect(settlementService.getMonthTrips).toHaveBeenCalledTimes(2));
  });

  it('exposes the refusal of the server and loads the trips again', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview();
    tripService.listTrips.mockReturnValue(okAsync([trip]));
    tripService.validateTrip.mockReturnValue(errAsync({ code: TripErrorCode.PASSENGERS_CHANGED }));

    const { result } = await renderHook(() => useTripsAndValidate(), { wrapper });
    await waitFor(() => expect(result.current.trips.data).toEqual([trip]));
    await act(async () => {
      result.current.validate.mutate({ trip, aboardIds: [] });
    });

    await waitFor(() =>
      expect(result.current.validate.error).toEqual({ code: TripErrorCode.PASSENGERS_CHANGED }),
    );
    expect(tripService.listTrips).toHaveBeenCalledTimes(2);
  });
});
