import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';

import { BEFORE_DEPARTURE, setDeviceTime } from '../../../../../utils/deviceTime';
import { aLocalDate, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { aTripOverview } from '../../../../../utils/tripFixtures';
import { useDayViewModel } from '@/features/week/screens/DayScreen/hooks/useDayViewModel';
import type { DayViewModel } from '@/features/week/screens/DayScreen/types';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { DayStatus, DomainErrorCode, TripErrorCode, WeekErrorCode } from '@taftafgo/domain/types';
import type { DayPlan, TripOverview } from '@taftafgo/domain/types';

const DATE = aLocalDate('2026-12-18');
const TRIP = aTripOverview();

const readContent = (viewModel: DayViewModel) =>
  viewModel.state.status === ScreenStatus.READY ? viewModel.state.data : undefined;

const renderViewModel = async (trips: TripOverview[] = [TRIP]) => {
  const accountWrapper = createAccountStateWrapper();
  accountWrapper.tripService.listTrips.mockReturnValue(okAsync(trips));
  accountWrapper.tripService.joinTrip.mockReturnValue(okAsync(undefined));
  accountWrapper.tripService.leaveTrip.mockReturnValue(okAsync(undefined));
  accountWrapper.weekService.setDayPlan.mockReturnValue(okAsync(undefined));
  const onSeatTaken = jest.fn();
  const onValidateTrip = jest.fn();
  const { result } = await renderHook(
    () => useDayViewModel({ date: DATE, onSeatTaken, onValidateTrip }),
    { wrapper: accountWrapper.wrapper },
  );
  await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));

  return { ...accountWrapper, onSeatTaken, onValidateTrip, result };
};

beforeEach(() => {
  setDeviceTime(BEFORE_DEPARTURE);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useDayViewModel', () => {
  it('shows the day, without a choice nor an error', async () => {
    const { result } = await renderViewModel();

    expect(result.current.dayLabel).toContain('18 décembre');
    expect(readContent(result.current)?.selectedStatus).toBeNull();
    expect(readContent(result.current)?.sections).toHaveLength(1);
    expect(result.current.actionError).toBeNull();
    expect(result.current.pendingTripId).toBeNull();
  });

  it('shows the choice as picked while it is being saved', async () => {
    const { result, weekService } = await renderViewModel();
    let finishSaving = () => {};
    weekService.setDayPlan.mockReturnValue(
      ResultAsync.fromSafePromise(
        new Promise<void>((resolve) => {
          finishSaving = resolve;
        }),
      ),
    );

    await act(() => result.current.onSelectStatus(DayStatus.REMOTE));

    await waitFor(() => expect(result.current.isSavingStatus).toBe(true));
    expect(readContent(result.current)?.selectedStatus).toBe(DayStatus.REMOTE);
    expect(weekService.setDayPlan).toHaveBeenCalledWith(DATE, DayStatus.REMOTE);

    const savedPlan: DayPlan = { date: DATE, status: DayStatus.REMOTE, isException: true };
    weekService.listDayPlans.mockReturnValue(okAsync([savedPlan]));
    await act(async () => finishSaving());

    await waitFor(() => expect(result.current.isSavingStatus).toBe(false));
    expect(readContent(result.current)?.selectedStatus).toBe(DayStatus.REMOTE);
  });

  it('says why a choice was refused', async () => {
    const { result, weekService } = await renderViewModel();
    weekService.setDayPlan.mockReturnValue(errAsync({ code: WeekErrorCode.ALREADY_DRIVING }));

    await act(() => result.current.onSelectStatus(DayStatus.REMOTE));

    await waitFor(() => expect(result.current.actionError).toBe(FR.day.alreadyDriving));
    expect(readContent(result.current)?.selectedStatus).toBeNull();
  });

  it('gets in a car at the price shown', async () => {
    const { onSeatTaken, result, tripService } = await renderViewModel();

    await act(() => result.current.onJoin(TRIP.id));

    await waitFor(() =>
      expect(tripService.joinTrip).toHaveBeenCalledWith(TRIP.id, TRIP.priceCents),
    );
    await waitFor(() => expect(onSeatTaken).toHaveBeenCalledTimes(1));
  });

  it('says nothing of a seat taken when the server refused it', async () => {
    const { onSeatTaken, result, tripService } = await renderViewModel();
    tripService.joinTrip.mockReturnValue(errAsync({ code: TripErrorCode.PRICE_CHANGED }));

    await act(() => result.current.onJoin(TRIP.id));

    await waitFor(() => expect(result.current.actionError).not.toBeNull());
    expect(onSeatTaken).not.toHaveBeenCalled();
  });

  it('gets out of a car', async () => {
    const { result, tripService } = await renderViewModel([aTripOverview({ isMeAboard: true })]);

    await act(() => result.current.onLeave(TRIP.id));

    await waitFor(() => expect(tripService.leaveTrip).toHaveBeenCalledWith(TRIP.id));
  });

  it('forgets a refusal once another action succeeds', async () => {
    const { result, tripService } = await renderViewModel();
    tripService.joinTrip.mockReturnValue(errAsync({ code: TripErrorCode.PRICE_CHANGED }));
    await act(() => result.current.onJoin(TRIP.id));
    await waitFor(() => expect(result.current.actionError).not.toBeNull());

    // The last action is told apart by its time: one that shares it would count as the same.
    setDeviceTime(BEFORE_DEPARTURE + 1000);
    await act(() => result.current.onSelectStatus(DayStatus.PASSENGER));

    await waitFor(() => expect(result.current.actionError).toBeNull());
  });

  it('opens the validation of a trip', async () => {
    const { onValidateTrip, result } = await renderViewModel();

    await act(() => result.current.onValidate(TRIP.id));

    expect(onValidateTrip).toHaveBeenCalledWith(TRIP);
  });

  it('ignores a trip it does not know', async () => {
    const { onValidateTrip, result, tripService } = await renderViewModel();

    await act(() => result.current.onJoin('trip-9'));
    await act(() => result.current.onLeave('trip-9'));
    await act(() => result.current.onValidate('trip-9'));

    expect(tripService.joinTrip).not.toHaveBeenCalled();
    expect(tripService.leaveTrip).not.toHaveBeenCalled();
    expect(onValidateTrip).not.toHaveBeenCalled();
  });

  it('fails when the trips cannot load', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listTrips.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    const { result } = await renderHook(
      () => useDayViewModel({ date: DATE, onSeatTaken: jest.fn(), onValidateTrip: jest.fn() }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
  });
});
