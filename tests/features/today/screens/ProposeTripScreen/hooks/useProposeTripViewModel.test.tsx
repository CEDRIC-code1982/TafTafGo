import { act, renderHook, waitFor } from '@testing-library/react-native';
import { err, errAsync, ok, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aMoney } from '../../../../../utils/tripFixtures';
import { useProposeTripViewModel } from '@/features/today/screens/ProposeTripScreen/hooks/useProposeTripViewModel';
import {
  MemberRole,
  TripErrorCode,
  toGroupId,
  toTripId,
  type MyGroup,
} from '@taftafgo/domain/types';

const aGroup = (id: string, name: string): MyGroup => ({
  id: toGroupId(id)._unsafeUnwrap(),
  name,
  role: MemberRole.ADMIN,
  memberCount: 3,
});

/** The ViewModel of « Je conduis » on Friday 18 December, once the groups have loaded. */
const renderViewModel = async (groups = [aGroup('group-1', 'Les Lève-tôt')]) => {
  const accountWrapper = createAccountStateWrapper();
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
  const onProposed = jest.fn();
  const rendered = await renderHook(() => useProposeTripViewModel(onProposed), {
    wrapper: accountWrapper.wrapper,
  });
  await waitFor(() => expect(rendered.result.current.isSubmitDisabled).toBe(false));

  return { ...accountWrapper, onProposed, result: rendered.result };
};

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

    const { result } = await renderHook(() => useProposeTripViewModel(jest.fn()), { wrapper });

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

    await act(() => result.current.onSelectDay('2026-12-21'));
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-18');

    await act(() => result.current.onSelectDay('2026-12-17'));
    expect(result.current.days.find((d) => d.isSelected)?.id).toBe('2026-12-17');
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
    const { onProposed, result, tripService } = await renderViewModel();

    await act(() => result.current.onSelectDay('2026-12-18'));
    await act(() => result.current.onChangeDepartureTime('7h30'));
    await act(() => result.current.onChangeReturnTime('17h'));
    await act(() => result.current.onMoreSeats());
    await act(() => result.current.onChangePrice('8,50 €'));
    await act(() => result.current.onSubmit());

    await waitFor(() => expect(onProposed).toHaveBeenCalledWith('2026-12-18'));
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
    const { onProposed, result, tripService } = await renderViewModel();
    tripService.proposeTrip.mockReturnValue(errAsync({ code: TripErrorCode.ALREADY_DRIVING }));

    await act(() => result.current.onChangePrice('8'));
    await act(() => result.current.onSubmit());

    await waitFor(() => expect(result.current.submitError).toBe('Tu conduis déjà ce jour-là.'));
    expect(onProposed).not.toHaveBeenCalled();

    await act(() => result.current.onSelectDay('2026-12-17'));
    expect(result.current.submitError).toBeNull();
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
});
