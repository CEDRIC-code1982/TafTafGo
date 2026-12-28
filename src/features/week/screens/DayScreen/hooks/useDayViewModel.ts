import { useCurrentTime } from '../../../../../hooks';
import { formatDayLabel } from '../../../../../locales';
import { mapScreenState, useJoinTrip, useLeaveTrip, useSetDayPlan } from '../../../../../state';
import { ScreenStatus, type ScreenState } from '../../../../../types/screenState';
import { toActionErrorMessage } from '../../../../today';
import { useWeekData } from '../../../hooks/useWeekData';
import type { WeekDataError } from '../../../types';
import { toDayContent, toPlanErrorMessage } from '../helper';
import type { DayContent, DayViewModel } from '../types';
import type { DayStatus, LocalDate, Trip } from '@taftafgo/domain/types';

interface DayViewModelParams {
  date: LocalDate;
  /** Opens the validation of the trip the user drove. */
  onValidateTrip: (trip: Trip) => void;
  /** The user has just got a seat in a car. */
  onSeatTaken: () => void;
}

/**
 * Logic of the modal of a day: what the user plans, and the cars they can get in ahead of time.
 * A choice shows as picked while it is being saved; the server takes or refuses each action.
 */
export const useDayViewModel = (params: DayViewModelParams): DayViewModel => {
  const currentTime = useCurrentTime();
  const weekData = useWeekData();
  const setDayPlan = useSetDayPlan();
  const join = useJoinTrip();
  const leave = useLeaveTrip();

  const today = weekData.today;
  const savedStatus = setDayPlan.isPending ? setDayPlan.variables.status : null;
  const joiningTripId = join.isPending ? join.variables.tripId : null;
  const leavingTripId = leave.isPending ? leave.variables : null;

  const toState = (): ScreenState<DayContent, WeekDataError> => {
    // The trips are only asked for once the day is known: this is what loading means here.
    if (today === undefined && weekData.state.status !== ScreenStatus.ERROR) {
      return { status: ScreenStatus.LOADING };
    }

    return mapScreenState(weekData.state, (data) => {
      const content = toDayContent(params.date, data, today ?? params.date, currentTime);

      return { ...content, selectedStatus: savedStatus ?? content.selectedStatus };
    });
  };

  // Only the last action counts: a success after a refusal makes that refusal obsolete.
  const toActionError = (): string | null => {
    const tripAction = join.submittedAt >= leave.submittedAt ? join : leave;
    if (setDayPlan.submittedAt > tripAction.submittedAt) {
      return setDayPlan.error === null ? null : toPlanErrorMessage(setDayPlan.error);
    }

    return tripAction.error === null ? null : toActionErrorMessage(tripAction.error);
  };

  const findTrip = (tripId: string) => weekData.trips.find((trip) => trip.id === tripId);

  const handleSelectStatus = (status: DayStatus) => {
    setDayPlan.mutate({ date: params.date, status });
  };

  const handleJoin = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      join.mutate(
        { tripId: trip.id, priceCents: trip.priceCents },
        { onSuccess: () => params.onSeatTaken() },
      );
    }
  };

  const handleLeave = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      leave.mutate(trip.id);
    }
  };

  const handleValidate = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      params.onValidateTrip(trip);
    }
  };

  return {
    dayLabel: formatDayLabel(params.date),
    state: toState(),
    actionError: toActionError(),
    isSavingStatus: setDayPlan.isPending,
    pendingTripId: joiningTripId ?? leavingTripId,
    onSelectStatus: handleSelectStatus,
    onJoin: handleJoin,
    onLeave: handleLeave,
    onValidate: handleValidate,
  };
};
