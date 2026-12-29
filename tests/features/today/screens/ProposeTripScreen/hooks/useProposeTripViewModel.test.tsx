import { act, renderHook, waitFor } from '@testing-library/react-native';
import { err, errAsync, ok, okAsync } from 'neverthrow';

import { BEFORE_DEPARTURE, setDeviceTime } from '../../../../../utils/deviceTime';
import { aLocalDate, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../../../../utils/tripFixtures';
import { useProposeTripViewModel } from '@/features/today/screens/ProposeTripScreen/hooks/useProposeTripViewModel';
import { TripChangeKind } from '@/types/tripChange';
import {
  DomainErrorCode,
  MemberRole,
  TripErrorCode,
  WorkWeekId,
  toGroupId,
  toTripId,
  type MyGroup,
  type TripOverview,
} from '@taftafgo/domain/types';

const aGroup = (id: string, name: string): MyGroup => ({
  id: toGroupId(id)._unsafeUnwrap(),
  name,
  role: MemberRole.ADMIN,
  memberCount: 3,
});

const ME = aParticipant('me', 'Sam', true);

/** The trip the signed-in user drives on Friday 18 December, from 08:05 to 17:45 for 8.00 EUR. */
const myTrip = (overrides: Partial<TripOverview> = {}): TripOverview =>
  aTripOverview({ driver: ME, isMeAboard: true, ...overrides });

const CLAIRE_AND_PAUL = [aParticipant('claire', 'Claire'), aParticipant('paul', 'Paul')];

/**
 * The ViewModel of « Je conduis », once the groups and trips have loaded: on Friday 18 December
 * unless another day is given.
 */
const renderViewModel = async (
  groups = [aGroup('group-1', 'Les Lève-tôt')],
  trips: TripOverview[] = [],
  today?: string,
) => {
  const accountWrapper = createAccountStateWrapper(today);
  accountWrapper.tripService.listTrips.mockReturnValue(okAsync(trips));
  accountWrapper.groupService.listMyGroups.mockReturnValue(okAsync(groups));
  accountWrapper.tripService.previewFullCar.mockReturnValue(
    ok({
      participantCount: 4,
      passengerShareCents: aMoney(200),
      driverShareCents: aMoney(200),
      isEven: true,
    }),
  );
  accountWrapper.tripService.proposeTrip.mockReturnValue(
    okAsync(toTripId('trip-9')._unsafeUnwrap()),
  );
  accountWrapper.tripService.updateTrip.mockReturnValue(okAsync(undefined));
  accountWrapper.tripService.cancelTrip.mockReturnValue(okAsync(undefined));
  const onDone = jest.fn();
  // The screen opens on the day of a trip to change, as its card does.
  const initialDate = trips.find((trip) => trip.driver.isMe)?.date;
  const rendered = await renderHook(() => useProposeTripViewModel({ initialDate, onDone }), {
    wrapper: accountWrapper.wrapper,
  });
  await waitFor(() => expect(rendered.result.current.isSubmitDisabled).toBe(false));

  return { ...accountWrapper, onDone, result: rendered.result };
};

beforeEach(() => {
  setDeviceTime(BEFORE_DEPARTURE);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useProposeTripViewModel', () => {
  it('starts on today, at 08:00 and 18:00, with 3 seats and no price', async () => {
    const { result } = await renderViewModel();

    expect(result.current.days.map((d) => d.id)).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-18');
    expect(result.current.departureTime).toBe('08:00');
    expect(result.current.returnTime).toBe('18:00');
    expect(result.current.seats).toBe(3);
    expect(result.current.price).toBe('');
    expect(result.current.preview).toBeUndefined();
    expect(result.current.submitError).toBeNull();
    // A single group goes without saying.
    expect(result.current.groups).toEqual([]);
  });

  it('waits for the groups before letting the trip be sent', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync([]));

    const { result } = await renderHook(() => useProposeTripViewModel({ onDone: jest.fn() }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.days).toHaveLength(5));
    expect(result.current.isSubmitDisabled).toBe(true);
  });

  it('lets the driver pick a group among several, and ignores one it does not know', async () => {
    const { result } = await renderViewModel([
      aGroup('group-1', 'Les Lève-tôt'),
      aGroup('group-2', 'Les Couche-tard'),
    ]);
    expect(result.current.groups).toEqual([
      { id: 'group-1', name: 'Les Lève-tôt', isSelected: true },
      { id: 'group-2', name: 'Les Couche-tard', isSelected: false },
    ]);

    await act(() => result.current.onSelectGroup('group-2'));
    await act(() => result.current.onSelectGroup('group-3'));

    expect(result.current.groups.find((g) => g.isSelected)?.id).toBe('group-2');
  });

  it('picks another day of the week, and ignores one outside it', async () => {
    const { result } = await renderViewModel();

    await act(() => result.current.onSelectDay('2026-12-28'));
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-18');

    await act(() => result.current.onSelectDay('2026-12-17'));
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-17');
  });

  it('offers next week too, on its first day', async () => {
    const { result } = await renderViewModel();
    expect(result.current.weeks.map((w) => [w.id, w.isSelected])).toEqual([
      [WorkWeekId.CURRENT, true],
      [WorkWeekId.NEXT, false],
    ]);

    await act(() => result.current.onSelectWeek(WorkWeekId.NEXT));

    expect(result.current.weeks.find((w) => w.isSelected)?.id).toBe(WorkWeekId.NEXT);
    expect(result.current.days[0]?.id).toBe('2026-12-21');
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-21');
  });

  it('offers no choice of week on a weekend: only the next one is left', async () => {
    const { result } = await renderViewModel(undefined, [], '2026-12-19');

    expect(result.current.weeks).toEqual([]);
    expect(result.current.days[0]?.id).toBe('2026-12-21');
  });

  it('keeps the seats from 1 to 8', async () => {
    const { result } = await renderViewModel();

    for (let i = 0; i < 3; i++) {
      await act(() => result.current.onFewerSeats());
    }
    expect(result.current.seats).toBe(1);
    expect(result.current.isFewerSeatsDisabled).toBe(true);

    for (let i = 0; i < 9; i++) {
      await act(() => result.current.onMoreSeats());
    }
    expect(result.current.seats).toBe(8);
    expect(result.current.isMoreSeatsDisabled).toBe(true);
  });

  it('previews the split of a full car as soon as the price reads as one', async () => {
    const { result, tripService } = await renderViewModel();

    await act(() => result.current.onChangePrice('8'));

    expect(tripService.previewFullCar).toHaveBeenLastCalledWith(800, 3);
    expect(result.current.preview?.emphasis.replace(/\s/g, ' ')).toBe('2,00 € chacun');
  });

  it('shows no split when the price cannot be shared', async () => {
    const { result, tripService } = await renderViewModel();
    tripService.previewFullCar.mockReturnValue(err({ code: TripErrorCode.PRICE_OUT_OF_RANGE }));

    await act(() => result.current.onChangePrice('8'));

    expect(result.current.preview).toBeUndefined();
  });

  it('explains each wrong field on submit, and sends nothing', async () => {
    const { result, tripService } = await renderViewModel();

    await act(() => result.current.onChangeDepartureTime('midi'));
    await act(() => result.current.onSubmit());

    await waitFor(() =>
      expect(result.current.departureTimeError).toBe('Indique une heure au format 08:00.'),
    );
    expect(result.current.priceError).toBe('Indique le prix de l’aller-retour.');
    expect(result.current.returnTimeError).toBeUndefined();
    expect(tripService.proposeTrip).not.toHaveBeenCalled();
  });

  it('sends the trip as the server reads it, then hands back its day', async () => {
    const { onDone, result, tripService } = await renderViewModel();

    await act(() => result.current.onSelectDay('2026-12-18'));
    await act(() => result.current.onChangeDepartureTime('7h30'));
    await act(() => result.current.onChangeReturnTime('17h'));
    await act(() => result.current.onMoreSeats());
    await act(() => result.current.onChangePrice('8,50 €'));
    await act(() => result.current.onSubmit());

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith({ kind: TripChangeKind.PROPOSED, date: '2026-12-18' }),
    );
    expect(tripService.proposeTrip).toHaveBeenCalledWith({
      groupId: 'group-1',
      date: '2026-12-18',
      departureTime: '07:30',
      returnTime: '17:00',
      priceCents: 850,
      seats: 4,
    });
  });

  it('shows why the server refused the trip, until the driver changes something', async () => {
    const { onDone, result, tripService } = await renderViewModel();
    tripService.proposeTrip.mockReturnValue(errAsync({ code: TripErrorCode.ALREADY_DRIVING }));

    await act(() => result.current.onChangePrice('8'));
    await act(() => result.current.onSubmit());

    await waitFor(() => expect(result.current.submitError).toBe('Tu conduis déjà ce jour-là.'));
    expect(onDone).not.toHaveBeenCalled();

    await act(() => result.current.onSelectDay('2026-12-17'));
    expect(result.current.submitError).toBeNull();
  });

  it('stays on the day refused, and shows the trip already driven from another device', async () => {
    // On a Wednesday the next days are free: the form must not move on to one of them.
    const { result, tripService } = await renderViewModel(undefined, [], '2026-12-16');
    tripService.proposeTrip.mockReturnValue(errAsync({ code: TripErrorCode.ALREADY_DRIVING }));
    tripService.listTrips.mockReturnValue(okAsync([myTrip({ date: aLocalDate('2026-12-16') })]));

    await act(() => result.current.onChangePrice('9'));
    await act(() => result.current.onSubmit());

    await waitFor(() => expect(result.current.isEditing).toBe(true));
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-16');
    expect(result.current.price).toBe('8,00');
    expect(result.current.submitError).toBe('Tu conduis déjà ce jour-là.');
  });

  it('clears the refusal on any other change too', async () => {
    const { result, tripService } = await renderViewModel([
      aGroup('group-1', 'Les Lève-tôt'),
      aGroup('group-2', 'Les Couche-tard'),
    ]);
    tripService.proposeTrip.mockReturnValue(errAsync({ code: TripErrorCode.TRIP_PAST }));
    await act(() => result.current.onChangePrice('8'));

    const refuseThen = async (change: () => void) => {
      await act(() => result.current.onSubmit());
      await waitFor(() => expect(result.current.submitError).not.toBeNull());
      await act(() => change());
      expect(result.current.submitError).toBeNull();
    };

    await refuseThen(() => result.current.onSelectGroup('group-2'));
    await refuseThen(() => result.current.onMoreSeats());
    await refuseThen(() => result.current.onChangeReturnTime('19:00'));
  });

  it('says so when the trips of the week cannot load, and sends nothing', async () => {
    const { groupService, tripService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync([aGroup('group-1', 'Les Lève-tôt')]));
    tripService.listTrips.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useProposeTripViewModel({ onDone: jest.fn() }), {
      wrapper,
    });

    await waitFor(() =>
      expect(result.current.submitError).toBe(
        'Tes trajets de la semaine n’ont pas pu être chargés. Ferme cet écran puis réessaie.',
      ),
    );
    expect(result.current.isSubmitDisabled).toBe(true);
  });
});

describe('useProposeTripViewModel, on a day the user already drives', () => {
  it('opens that trip, in its own group', async () => {
    const { result, tripService } = await renderViewModel(
      [aGroup('group-1', 'Les Lève-tôt'), aGroup('group-2', 'Les Couche-tard')],
      [
        myTrip({
          groupId: toGroupId('group-2')._unsafeUnwrap(),
          groupName: 'Les Couche-tard',
          seats: 2,
        }),
      ],
    );

    expect(tripService.listTrips).toHaveBeenCalledWith('2026-12-14', '2026-12-25');
    expect(result.current).toMatchObject({
      isEditing: true,
      departureTime: '08:05',
      returnTime: '17:45',
      price: '8,00',
      seats: 2,
      isPriceLocked: false,
      timesNotice: null,
      cancelWarning: 'Personne n’est encore monté dans ta voiture.',
      groups: [{ id: 'group-2', name: 'Les Couche-tard', isSelected: true }],
    });
  });

  it('offers a trip when someone else drives that day', async () => {
    const { result } = await renderViewModel(undefined, [aTripOverview()]);

    expect(result.current.isEditing).toBe(false);
    expect(result.current.departureTime).toBe('08:00');
  });

  it('goes back to an empty form on another day', async () => {
    const { result } = await renderViewModel(undefined, [myTrip()]);

    await act(() => result.current.onSelectDay('2026-12-17'));

    expect(result.current).toMatchObject({ isEditing: false, departureTime: '08:00', price: '' });

    await act(() => result.current.onSelectDay('2026-12-18'));

    expect(result.current).toMatchObject({ isEditing: true, departureTime: '08:05' });
  });

  it('opens on the day it is given', async () => {
    const { tripService, groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync([aGroup('group-1', 'Les Lève-tôt')]));
    tripService.listTrips.mockReturnValue(okAsync([myTrip({ date: aLocalDate('2026-12-17') })]));

    const { result } = await renderHook(
      () => useProposeTripViewModel({ initialDate: aLocalDate('2026-12-17'), onDone: jest.fn() }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isEditing).toBe(true));
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-17');
  });

  it('saves the price, the times and the seats while nobody is aboard', async () => {
    const { onDone, result, tripService } = await renderViewModel(undefined, [myTrip()]);

    await act(() => result.current.onChangeDepartureTime('8h30'));
    await act(() => result.current.onChangePrice('9'));
    await act(() => result.current.onFewerSeats());
    expect(result.current.timesNotice).toBeNull();
    await act(() => result.current.onSubmit());

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith({ kind: TripChangeKind.UPDATED, date: '2026-12-18' }),
    );
    expect(tripService.updateTrip).toHaveBeenCalledWith('trip-1', {
      departureTime: '08:30',
      returnTime: '17:45',
      priceCents: 900,
      seats: 2,
    });
    expect(tripService.proposeTrip).not.toHaveBeenCalled();
  });

  it('locks the price, keeps the seats taken and says whom to warn with passengers', async () => {
    const { result } = await renderViewModel(undefined, [
      myTrip({ passengers: CLAIRE_AND_PAUL, freeSeats: 1 }),
    ]);
    expect(result.current.isPriceLocked).toBe(true);
    expect(result.current.timesNotice).toBeNull();
    expect(result.current.cancelWarning).toContain('préviens aussi Claire et Paul');

    await act(() => result.current.onChangeReturnTime('18:30'));
    await act(() => result.current.onFewerSeats());

    expect(result.current.timesNotice).toContain('préviens aussi Claire et Paul');
    expect(result.current.seats).toBe(2);
    expect(result.current.isFewerSeatsDisabled).toBe(true);
  });

  it('puts the price of the trip back when a passenger gets in meanwhile', async () => {
    const { onDone, result, tripService } = await renderViewModel(undefined, [myTrip()]);
    tripService.updateTrip.mockReturnValueOnce(errAsync({ code: TripErrorCode.PRICE_LOCKED }));
    tripService.listTrips.mockReturnValue(
      okAsync([myTrip({ passengers: CLAIRE_AND_PAUL, freeSeats: 1 })]),
    );

    await act(() => result.current.onChangeDepartureTime('8h30'));
    await act(() => result.current.onChangePrice('9'));
    await act(() => result.current.onSubmit());

    await waitFor(() => expect(result.current.isPriceLocked).toBe(true));
    expect(result.current.submitError).toBe('Quelqu’un vient de monter : le prix ne change plus.');
    expect(result.current.price).toBe('8,00');
    // What the driver typed elsewhere stays.
    expect(result.current.departureTime).toBe('8h30');
    expect(onDone).not.toHaveBeenCalled();

    await act(() => result.current.onSubmit());

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(tripService.updateTrip).toHaveBeenLastCalledWith('trip-1', {
      departureTime: '08:30',
      returnTime: '17:45',
      priceCents: 800,
      seats: 3,
    });
  });

  it('cancels the trip, and stays on it until the screen closes', async () => {
    const { onDone, result, tripService } = await renderViewModel(undefined, [myTrip()]);
    tripService.listTrips.mockReturnValue(okAsync([]));

    await act(() => result.current.onCancelTrip());

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith({ kind: TripChangeKind.CANCELLED, date: '2026-12-18' }),
    );
    expect(tripService.cancelTrip).toHaveBeenCalledWith('trip-1', []);
    expect(result.current.isEditing).toBe(true);
  });

  it('names whoever got in before the driver could cancel, then cancels for them too', async () => {
    const { onDone, result, tripService } = await renderViewModel(undefined, [myTrip()]);
    tripService.cancelTrip.mockReturnValueOnce(errAsync({ code: TripErrorCode.PASSENGER_JOINED }));
    tripService.listTrips.mockReturnValue(
      okAsync([myTrip({ passengers: CLAIRE_AND_PAUL, freeSeats: 1 })]),
    );

    await act(() => result.current.onCancelTrip());

    await waitFor(() =>
      expect(result.current.submitError).toContain('Quelqu’un vient de monter dans ta voiture.'),
    );
    expect(result.current.cancelWarning).toContain('préviens aussi Claire et Paul');
    expect(onDone).not.toHaveBeenCalled();

    await act(() => result.current.onCancelTrip());

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(tripService.cancelTrip).toHaveBeenLastCalledWith('trip-1', ['claire', 'paul']);
  });

  it('keeps nothing typed for a trip when it shows another one on the same terms', async () => {
    const { result } = await renderViewModel(undefined, [
      myTrip(),
      myTrip({ id: toTripId('trip-2')._unsafeUnwrap(), date: aLocalDate('2026-12-17') }),
    ]);
    await act(() => result.current.onSelectDay('2026-12-18'));
    await act(() => result.current.onChangeDepartureTime('9h30'));

    await act(() => result.current.onSelectDay('2026-12-17'));

    expect(result.current.isEditing).toBe(true);
    await waitFor(() => expect(result.current.departureTime).toBe('08:05'));
  });

  it('shows why the trip could not be cancelled, until the driver changes something', async () => {
    const { onDone, result, tripService } = await renderViewModel(undefined, [myTrip()]);
    tripService.cancelTrip.mockReturnValue(errAsync({ code: TripErrorCode.TRIP_PAST }));

    await act(() => result.current.onCancelTrip());

    await waitFor(() =>
      expect(result.current.submitError).toBe('Ce trajet est déjà parti : il ne se modifie plus.'),
    );
    expect(onDone).not.toHaveBeenCalled();

    await act(() => result.current.onMoreSeats());
    expect(result.current.submitError).toBeNull();
  });

  it('cancels nothing on a day without a trip', async () => {
    const { result, tripService } = await renderViewModel();

    await act(() => result.current.onCancelTrip());

    expect(tripService.cancelTrip).not.toHaveBeenCalled();
  });
});
