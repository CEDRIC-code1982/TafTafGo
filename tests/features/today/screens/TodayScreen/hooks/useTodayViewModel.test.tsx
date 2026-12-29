import { act, renderHook, waitFor } from '@testing-library/react-native';
import { err, errAsync, okAsync, ResultAsync } from 'neverthrow';

import { AFTER_DEPARTURE, BEFORE_DEPARTURE, setDeviceTime } from '../../../../../utils/deviceTime';
import {
  aLocalDate,
  createAccountStateWrapper,
  createFakeServices,
  createStateWrapper,
} from '../../../../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../../../../utils/tripFixtures';
import { toTodayContent } from '@/features/today/screens/TodayScreen/helper';
import { useTodayViewModel } from '@/features/today/screens/TodayScreen/hooks/useTodayViewModel';
import { ScreenStatus } from '@/types/screenState';
import { TripChangeKind, type TripChange } from '@/types/tripChange';
import {
  DomainErrorCode,
  toTripId,
  TripErrorCode,
  type Presence,
  type TripError,
  type TripOverview,
} from '@taftafgo/domain/types';

/** A request that never answers, to look at what the screen shows meanwhile. */
const aPendingResult = () => new ResultAsync<void, TripError>(new Promise(() => undefined));

/** A trip the user drove the day before. */
const MY_PAST_TRIP = aTripOverview({
  id: toTripId('trip-past')._unsafeUnwrap(),
  date: aLocalDate('2026-12-17'),
  departsAt: '2026-12-17T07:05:00+00:00',
  driver: aParticipant('me', 'Sam', true),
  isMeAboard: true,
});

const NORA_WITHOUT_SEAT: Presence = {
  colleagueCount: 7,
  unseatedColleagues: [{ memberId: aParticipant('nora', 'Nora').memberId, firstName: 'Nora' }],
};

const renderToday = (
  wrapper: ReturnType<typeof createAccountStateWrapper>['wrapper'],
  tripChange?: TripChange,
) =>
  renderHook(
    () =>
      useTodayViewModel({
        tripChange,
        onEditTrip: jest.fn(),
        onSeatTaken: jest.fn(),
        onValidateTrip: jest.fn(),
      }),
    { wrapper },
  );

/** The ViewModel over one trip of Léa's, once the trips have loaded. */
const renderWithOneTrip = async (trip = aTripOverview(), recentTrips: TripOverview[] = []) => {
  const accountWrapper = createAccountStateWrapper();
  accountWrapper.tripService.listTrips.mockImplementation((from) =>
    okAsync(from === '2026-12-18' ? [trip] : recentTrips),
  );
  const onEditTrip = jest.fn();
  const onSeatTaken = jest.fn();
  const onValidateTrip = jest.fn();
  const { result } = await renderHook(
    () => useTodayViewModel({ onEditTrip, onSeatTaken, onValidateTrip }),
    { wrapper: accountWrapper.wrapper },
  );
  await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));

  return { ...accountWrapper, onEditTrip, onSeatTaken, onValidateTrip, result };
};

describe('useTodayViewModel', () => {
  beforeEach(() => setDeviceTime(BEFORE_DEPARTURE));

  afterEach(() => jest.restoreAllMocks());

  it('hands the view the cars of today, read in the device time zone', async () => {
    const { result, tripService } = await renderWithOneTrip();

    expect(result.current.dayLabel).toBe('Vendredi 18 décembre');
    expect(result.current.state).toEqual({
      status: ScreenStatus.READY,
      data: toTodayContent([aTripOverview()], BEFORE_DEPARTURE),
    });
    expect(result.current.recentSection).toBeNull();
    expect(tripService.listTrips).toHaveBeenCalledWith('2026-12-18', '2026-12-18');
    expect(tripService.listTrips).toHaveBeenCalledWith('2026-11-17', '2026-12-17');
  });

  it('adds the last trips of the user, and opens one of them to say who rode', async () => {
    const { onValidateTrip, result } = await renderWithOneTrip(aTripOverview(), [MY_PAST_TRIP]);

    await waitFor(() => expect(result.current.recentSection?.trips).toHaveLength(1));
    await act(async () => {
      result.current.onValidate('trip-past');
    });

    expect(onValidateTrip).toHaveBeenCalledWith(MY_PAST_TRIP);
  });

  it('opens the trip of the day to say who rode, and ignores one it does not know', async () => {
    setDeviceTime(AFTER_DEPARTURE);
    const { onValidateTrip, result } = await renderWithOneTrip();

    await act(async () => {
      result.current.onValidate('trip-unknown');
    });
    expect(onValidateTrip).not.toHaveBeenCalled();

    await act(async () => {
      result.current.onValidate('trip-1');
    });
    expect(onValidateTrip).toHaveBeenCalledWith(aTripOverview());
  });

  it('is empty when nobody drives today', async () => {
    const { wrapper } = createAccountStateWrapper();

    const { result } = await renderToday(wrapper);

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.EMPTY));
    expect(result.current.confirmation).toBeNull();
  });

  it('confirms what the user just did with their trip', async () => {
    const { wrapper } = createAccountStateWrapper();
    const tripChange = { kind: TripChangeKind.PROPOSED, date: aLocalDate('2026-12-21') };

    const { result } = await renderToday(wrapper, tripChange);

    expect(result.current.confirmation).toBe('Trajet proposé pour lundi 21 décembre.');
    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.EMPTY));
  });

  it('opens the trip to change on its day, and ignores one it does not know', async () => {
    const { onEditTrip, result } = await renderWithOneTrip();

    await act(async () => {
      result.current.onEdit('trip-unknown');
    });
    expect(onEditTrip).not.toHaveBeenCalled();

    await act(async () => {
      result.current.onEdit('trip-1');
    });
    expect(onEditTrip).toHaveBeenCalledWith('2026-12-18');
  });

  it('hands the view the error of the clock, without asking for any trip', async () => {
    const services = createFakeServices({ today: () => err({ code: DomainErrorCode.OFFLINE }) });
    const wrapper = createStateWrapper(services);

    const { result } = await renderToday(wrapper);

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
    expect(result.current.state).toEqual(
      expect.objectContaining({ error: { code: DomainErrorCode.OFFLINE }, cache: null }),
    );
    expect(result.current.dayLabel).toBeNull();
    expect(services.tripService.listTrips).not.toHaveBeenCalled();
    expect(services.weekService.getTodayPresence).not.toHaveBeenCalled();
  });

  it('takes a seat, and spins that card while it lasts', async () => {
    const { onSeatTaken, result, tripService } = await renderWithOneTrip();
    tripService.joinTrip.mockReturnValue(aPendingResult());

    await act(async () => {
      result.current.onJoin('trip-1');
    });

    await waitFor(() => expect(result.current.pendingTripId).toBe('trip-1'));
    expect(tripService.joinTrip).toHaveBeenCalledWith('trip-1', 800);
    expect(onSeatTaken).not.toHaveBeenCalled();
  });

  it('says that a seat was taken, once the server accepted it', async () => {
    const { onSeatTaken, result, tripService } = await renderWithOneTrip();
    tripService.joinTrip.mockReturnValue(okAsync(undefined));

    await act(async () => {
      result.current.onJoin('trip-1');
    });

    await waitFor(() => expect(onSeatTaken).toHaveBeenCalledTimes(1));
  });

  it('says nothing of a seat taken when the server refused it', async () => {
    const { onSeatTaken, result, tripService } = await renderWithOneTrip();
    tripService.joinTrip.mockReturnValue(errAsync({ code: DomainErrorCode.TRIP_FULL }));

    await act(async () => {
      result.current.onJoin('trip-1');
    });

    await waitFor(() => expect(result.current.pendingTripId).toBeNull());
    expect(onSeatTaken).not.toHaveBeenCalled();
  });

  it('tells why a seat could not be taken', async () => {
    const { result, tripService } = await renderWithOneTrip();
    tripService.joinTrip.mockReturnValue(errAsync({ code: DomainErrorCode.TRIP_FULL }));

    await act(async () => {
      result.current.onJoin('trip-1');
    });

    await waitFor(() =>
      expect(result.current.actionError).toBe('Cette voiture vient de se remplir.'),
    );
    expect(result.current.pendingTripId).toBeNull();
  });

  it('shows the new price when it has just changed, then gets in at that price', async () => {
    const { result, tripService } = await renderWithOneTrip();
    const repricedTrip = aTripOverview({ priceCents: aMoney(1000) });
    tripService.joinTrip.mockReturnValue(errAsync({ code: TripErrorCode.PRICE_CHANGED }));
    tripService.listTrips.mockReturnValue(okAsync([repricedTrip]));

    await act(async () => {
      result.current.onJoin('trip-1');
    });

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: ScreenStatus.READY,
        data: toTodayContent([repricedTrip], BEFORE_DEPARTURE),
      }),
    );
    expect(result.current.actionError).toBe(
      'Le prix vient de changer. Regarde le nouveau prix avant de monter.',
    );

    await act(async () => {
      result.current.onJoin('trip-1');
    });

    expect(tripService.joinTrip).toHaveBeenLastCalledWith('trip-1', 1000);
  });

  it('gives up a seat, and keeps quiet when it was already given up', async () => {
    const { result, tripService } = await renderWithOneTrip(aTripOverview({ isMeAboard: true }));
    tripService.leaveTrip.mockReturnValue(errAsync({ code: TripErrorCode.NOT_ON_TRIP }));

    await act(async () => {
      result.current.onLeave('trip-1');
    });

    await waitFor(() => expect(tripService.leaveTrip).toHaveBeenCalledWith('trip-1'));
    expect(result.current.actionError).toBeNull();
  });

  it('shows the message of the action tapped last only', async () => {
    const { result, tripService } = await renderWithOneTrip();
    tripService.joinTrip.mockReturnValue(errAsync({ code: DomainErrorCode.TRIP_FULL }));
    tripService.leaveTrip.mockReturnValue(okAsync(undefined));

    await act(async () => {
      result.current.onJoin('trip-1');
    });
    await waitFor(() => expect(result.current.actionError).not.toBeNull());
    await act(async () => {
      result.current.onLeave('trip-1');
    });

    await waitFor(() => expect(result.current.actionError).toBeNull());
  });

  it('ignores a trip it does not know', async () => {
    const { result, tripService } = await renderWithOneTrip();

    await act(async () => {
      result.current.onJoin('trip-unknown');
      result.current.onLeave('trip-unknown');
    });

    expect(tripService.joinTrip).not.toHaveBeenCalled();
    expect(tripService.leaveTrip).not.toHaveBeenCalled();
  });

  it('loads the trips again on a pull-to-refresh, and says so while it lasts', async () => {
    const { result, tripService } = await renderWithOneTrip();

    await act(async () => {
      result.current.onRefresh();
    });

    await waitFor(() => expect(result.current.isRefreshing).toBe(false));
    // Twice for the day, twice for the last trips.
    expect(tripService.listTrips).toHaveBeenCalledTimes(4);
  });

  it('tells who is at the office and who has no seat yet', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    weekService.getTodayPresence.mockReturnValue(okAsync(NORA_WITHOUT_SEAT));

    const { result } = await renderToday(wrapper);

    await waitFor(() => expect(result.current.presenceLabel).toBe('7 collègues au bureau'));
    expect(result.current.unseatedNotice).toBe('Nora est au bureau mais n’a pas encore de place.');
  });

  it('reads the presence again on a pull-to-refresh', async () => {
    const { result, weekService } = await renderWithOneTrip();
    expect(result.current.presenceLabel).toBeNull();
    weekService.getTodayPresence.mockReturnValue(okAsync(NORA_WITHOUT_SEAT));

    await act(async () => {
      result.current.onRefresh();
    });

    await waitFor(() => expect(result.current.presenceLabel).toBe('7 collègues au bureau'));
  });

  it('keeps the cars on screen when the presence cannot be read', async () => {
    const { tripService, weekService, wrapper } = createAccountStateWrapper();
    tripService.listTrips.mockReturnValue(okAsync([aTripOverview()]));
    weekService.getTodayPresence.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderToday(wrapper);

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
    expect(weekService.getTodayPresence).toHaveBeenCalled();
    expect(result.current.presenceLabel).toBeNull();
    expect(result.current.unseatedNotice).toBeNull();
  });
});
