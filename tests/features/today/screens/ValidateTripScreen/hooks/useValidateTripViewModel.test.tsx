import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, ok, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../../../../utils/tripFixtures';
import { useValidateTripViewModel } from '@/features/today/screens/ValidateTripScreen/hooks/useValidateTripViewModel';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { TripChangeKind } from '@/types/tripChange';
import { TripErrorCode, type TripCandidate, type TripOverview } from '@taftafgo/domain/types';

const MY_TRIP = aTripOverview({
  driver: aParticipant('me', 'Sam', true),
  isMeAboard: true,
  passengers: [aParticipant('claire', 'Claire'), aParticipant('paul', 'Paul')],
});
const MY_VALIDATED_TRIP: TripOverview = {
  ...MY_TRIP,
  validation: {
    validatedAt: '2026-12-18T18:00:00+00:00',
    passengerShareCents: aMoney(267),
    driverShareCents: aMoney(266),
  },
};
const ZOE: TripCandidate = {
  memberId: aParticipant('zoe', 'Zoé').memberId,
  firstName: 'Zoé',
  isAvailable: true,
};

const renderValidateTrip = async (trips: TripOverview[] = [MY_TRIP]) => {
  const { tripService, wrapper } = createAccountStateWrapper();
  tripService.listTrips.mockReturnValue(okAsync(trips));
  tripService.listCandidates.mockReturnValue(okAsync([ZOE]));
  tripService.splitCost.mockImplementation((input) =>
    ok(
      [input.driverId, ...input.passengerIds].map((participantId) => ({
        participantId,
        amountCents: aMoney(200),
      })),
    ),
  );
  const onDone = jest.fn();
  const { result } = await renderHook(
    () => useValidateTripViewModel({ tripId: MY_TRIP.id, date: MY_TRIP.date, onDone }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.state.status).not.toBe(ScreenStatus.LOADING));

  /** Who is ticked on the screen. */
  const getAboardIds = () => {
    const { state } = result.current;
    if (state.status !== ScreenStatus.READY) {
      return null;
    }

    return state.data.attendees.filter((a) => a.isAboard).map((a) => a.id);
  };

  const addZoe = async () => {
    await act(async () => result.current.onShowColleagues());
    await waitFor(() => expect(result.current.colleagues?.items).toHaveLength(1));
    await act(async () => result.current.onAddColleague('zoe'));
  };

  return { addZoe, getAboardIds, onDone, result, tripService };
};

describe('useValidateTripViewModel', () => {
  it('ticks everyone with a seat, on the day of the trip', async () => {
    const { getAboardIds, result, tripService } = await renderValidateTrip();

    expect(result.current.overline).toBe('Vendredi 18 décembre · ta voiture');
    expect(getAboardIds()).toEqual(['claire', 'paul']);
    expect(result.current.isCorrecting).toBe(false);
    expect(tripService.listTrips).toHaveBeenCalledWith('2026-12-18', '2026-12-18');
  });

  it('has nothing to validate when the trip is gone', async () => {
    const { result, tripService } = await renderValidateTrip([]);

    await act(async () => {
      result.current.onSubmit();
      result.current.onCancelTrip();
    });

    expect(result.current.state).toEqual({ status: ScreenStatus.EMPTY });
    expect(tripService.validateTrip).not.toHaveBeenCalled();
    expect(tripService.cancelTrip).not.toHaveBeenCalled();
  });

  it('splits the price again between the people still ticked', async () => {
    const { getAboardIds, result, tripService } = await renderValidateTrip();

    await act(async () => result.current.onToggle('paul'));

    expect(getAboardIds()).toEqual(['claire']);
    expect(tripService.splitCost).toHaveBeenLastCalledWith({
      priceCents: 800,
      driverId: 'me',
      passengerIds: ['claire'],
    });

    await act(async () => result.current.onToggle('paul'));

    expect(getAboardIds()).toEqual(['claire', 'paul']);
  });

  it('ignores someone it does not know', async () => {
    const { getAboardIds, result } = await renderValidateTrip();

    await act(async () => {
      result.current.onToggle('nobody');
      result.current.onAddColleague('nobody');
    });

    expect(getAboardIds()).toEqual(['claire', 'paul']);
  });

  it('asks for a confirmation once nobody is ticked any more', async () => {
    const { result } = await renderValidateTrip();
    expect(result.current.isAloneConfirmationNeeded).toBe(false);

    await act(async () => result.current.onToggle('claire'));
    await act(async () => result.current.onToggle('paul'));

    expect(result.current.isAloneConfirmationNeeded).toBe(true);
  });

  it('asks for none when nobody had a seat', async () => {
    const { result } = await renderValidateTrip([{ ...MY_TRIP, passengers: [] }]);

    expect(result.current.isAloneConfirmationNeeded).toBe(false);
  });

  it('loads the colleagues once asked for, then adds one or takes them back', async () => {
    const { addZoe, getAboardIds, result, tripService } = await renderValidateTrip();
    expect(result.current.colleagues).toBeNull();
    expect(tripService.listCandidates).not.toHaveBeenCalled();

    await addZoe();

    expect(getAboardIds()).toEqual(['claire', 'paul', 'zoe']);
    expect(result.current.colleagues?.items).toEqual([]);

    await act(async () => result.current.onToggle('zoe'));

    expect(getAboardIds()).toEqual(['claire', 'paul']);
    expect(result.current.colleagues?.items).toHaveLength(1);
  });

  it('validates the trip with the people ticked', async () => {
    const { addZoe, onDone, result, tripService } = await renderValidateTrip();
    tripService.validateTrip.mockReturnValue(okAsync(undefined));
    await act(async () => result.current.onToggle('paul'));
    await addZoe();

    await act(async () => result.current.onSubmit());

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith({ kind: TripChangeKind.VALIDATED, date: '2026-12-18' }),
    );
    expect(tripService.validateTrip).toHaveBeenCalledWith(MY_TRIP, ['claire', 'zoe']);
  });

  it('keeps the form as it was sent while the trip is loaded again', async () => {
    const { onDone, result, tripService } = await renderValidateTrip();
    tripService.validateTrip.mockReturnValue(okAsync(undefined));
    tripService.listTrips.mockReturnValue(okAsync([MY_VALIDATED_TRIP]));

    await act(async () => result.current.onSubmit());

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(result.current.isCorrecting).toBe(false);
  });

  it('corrects a trip already validated', async () => {
    const { onDone, result, tripService } = await renderValidateTrip([MY_VALIDATED_TRIP]);
    tripService.validateTrip.mockReturnValue(okAsync(undefined));
    expect(result.current.isCorrecting).toBe(true);

    await act(async () => result.current.onToggle('paul'));
    await act(async () => result.current.onSubmit());

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith({ kind: TripChangeKind.CORRECTED, date: '2026-12-18' }),
    );
    expect(tripService.validateTrip).toHaveBeenCalledWith(MY_VALIDATED_TRIP, ['claire']);
  });

  it('cancels a trip that did not take place', async () => {
    const { onDone, result, tripService } = await renderValidateTrip();
    tripService.cancelTrip.mockReturnValue(okAsync(undefined));

    await act(async () => result.current.onCancelTrip());

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith({ kind: TripChangeKind.CANCELLED, date: '2026-12-18' }),
    );
    expect(tripService.cancelTrip).toHaveBeenCalledWith('trip-1', ['claire', 'paul']);
  });

  it('keeps the ticks after a refusal, on the list as it is now', async () => {
    const { getAboardIds, onDone, result, tripService } = await renderValidateTrip();
    tripService.validateTrip.mockReturnValue(errAsync({ code: TripErrorCode.PASSENGERS_CHANGED }));
    const marc = aParticipant('marc', 'Marc');
    await act(async () => result.current.onToggle('paul'));
    tripService.listTrips.mockReturnValue(
      okAsync([{ ...MY_TRIP, passengers: [...MY_TRIP.passengers, marc] }]),
    );

    await act(async () => result.current.onSubmit());

    await waitFor(() => expect(result.current.submitError).toBe(FR.validateTrip.passengersChanged));
    await waitFor(() => expect(getAboardIds()).toEqual(['claire', 'marc']));
    expect(onDone).not.toHaveBeenCalled();
  });

  it('forgets the refusal as soon as the list changes', async () => {
    const { result, tripService } = await renderValidateTrip();
    tripService.cancelTrip.mockReturnValue(errAsync({ code: TripErrorCode.TRIP_VALIDATED }));
    await act(async () => result.current.onCancelTrip());
    await waitFor(() => expect(result.current.submitError).toBe(FR.validateTrip.alreadyValidated));

    await act(async () => result.current.onToggle('paul'));

    await waitFor(() => expect(result.current.submitError).toBeNull());
  });
});
