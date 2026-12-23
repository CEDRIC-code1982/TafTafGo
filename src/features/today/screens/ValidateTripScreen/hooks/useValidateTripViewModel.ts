import { useMemo, useState } from 'react';

import { FR, formatDayLabel } from '../../../../../locales';
import {
  toScreenState,
  useCancelTrip,
  useTripCandidates,
  useTrips,
  useTripSplit,
  useValidateTrip,
} from '../../../../../state';
import { ScreenStatus } from '../../../../../types/screenState';
import { TripChangeKind, type TripChange } from '../../../../../types/tripChange';
import {
  findMyTrip,
  toAboardIds,
  toColleagueList,
  toContentState,
  toCostInput,
  toRoster,
  toValidateTripContent,
  toValidationErrorMessage,
  type MemberTicks,
} from '../helper';
import type { ValidateTripViewModel } from '../types';
import type { LocalDate, TripCandidate, TripId, TripOverview } from '@taftafgo/domain/types';

interface ValidateTripViewModelParams {
  tripId: TripId;
  /** The day of the trip: the trips are loaded by day. */
  date: LocalDate;
  /** Gets what the server took: a trip validated, corrected or cancelled. */
  onDone: (change: TripChange) => void;
}

/**
 * Logic of the « Valider le trajet » screen: the driver says who really rode, with the split as
 * they tick, then validates or corrects the trip, or says it did not take place. The ticks stay
 * when the trip is loaded again after a refusal. The server books the amounts; the ones shown
 * here are a preview.
 */
export const useValidateTripViewModel = (
  params: ValidateTripViewModelParams,
): ValidateTripViewModel => {
  const trips = useTrips({ from: params.date, to: params.date });
  const validateTrip = useValidateTrip();
  const cancelTrip = useCancelTrip();
  const [ticks, setTicks] = useState<MemberTicks>({});
  const [addedColleagues, setAddedColleagues] = useState<TripCandidate[]>([]);
  const [areColleaguesShown, setAreColleaguesShown] = useState(false);
  const [sentTrip, setSentTrip] = useState<TripOverview | null>(null);
  const candidates = useTripCandidates(areColleaguesShown ? params.tripId : undefined);

  // The trips are loaded again before a change settles: the form stays as it was sent until then,
  // instead of turning into a correction, or into nothing, while the screen closes.
  const trip = sentTrip ?? findMyTrip(trips.data ?? [], params.tripId);

  const roster = useMemo(
    () => (trip === undefined ? [] : toRoster(trip, ticks, addedColleagues)),
    [trip, ticks, addedColleagues],
  );
  const costInput = useMemo(
    () => (trip === undefined ? undefined : toCostInput(trip, roster)),
    [trip, roster],
  );
  const shares = useTripSplit(costInput);

  const content = trip === undefined ? null : toValidateTripContent(trip, roster, shares);
  const state =
    sentTrip !== null && content !== null
      ? { status: ScreenStatus.READY, data: content }
      : toContentState(
          toScreenState(trips, () => false),
          content,
        );

  // Any change makes the refusal of the previous attempt obsolete.
  const resetRefusal = () => {
    for (const mutation of [validateTrip, cancelTrip]) {
      if (mutation.isError) {
        mutation.reset();
      }
    }
  };

  const handleToggle = (memberId: string) => {
    const member = roster.find((m) => m.id === memberId);
    if (member === undefined) {
      return;
    }
    resetRefusal();
    if (member.isAdded) {
      setAddedColleagues(addedColleagues.filter((c) => c.memberId !== memberId));

      return;
    }
    setTicks({ ...ticks, [memberId]: !member.isAboard });
  };

  const handleAddColleague = (memberId: string) => {
    const colleague = candidates.data?.find((c) => c.memberId === memberId);
    if (colleague !== undefined) {
      resetRefusal();
      setAddedColleagues([...addedColleagues, colleague]);
    }
  };

  /** Holds the form as it is sent; the callbacks of the change let it go, or hand it over. */
  const holdForm = (heldTrip: TripOverview, kind: TripChangeKind) => {
    resetRefusal();
    setSentTrip(heldTrip);

    return {
      onError: () => setSentTrip(null),
      onSuccess: () => params.onDone({ kind, date: params.date }),
    };
  };

  const handleSubmit = () => {
    if (trip !== undefined) {
      const kind = trip.validation === null ? TripChangeKind.VALIDATED : TripChangeKind.CORRECTED;
      const callbacks = holdForm(trip, kind);
      validateTrip.mutate({ trip, aboardIds: toAboardIds(roster) }, callbacks);
    }
  };

  const handleCancelTrip = () => {
    if (trip !== undefined) {
      const passengerIds = trip.passengers.map((p) => p.memberId);
      const callbacks = holdForm(trip, TripChangeKind.CANCELLED);
      cancelTrip.mutate({ tripId: trip.id, passengerIds }, callbacks);
    }
  };

  return {
    overline: FR.validateTrip.overline(formatDayLabel(params.date)),
    state,
    isCorrecting: trip !== undefined && trip.validation !== null,
    isAloneConfirmationNeeded: roster.length > 0 && !roster.some((member) => member.isAboard),
    colleagues: areColleaguesShown ? toColleagueList(candidates, roster) : null,
    submitError: toValidationErrorMessage(validateTrip.error ?? cancelTrip.error),
    isSubmitting: validateTrip.isPending,
    isCancelling: cancelTrip.isPending,
    onToggle: handleToggle,
    onShowColleagues: () => setAreColleaguesShown(true),
    onAddColleague: handleAddColleague,
    onSubmit: handleSubmit,
    onCancelTrip: handleCancelTrip,
  };
};
