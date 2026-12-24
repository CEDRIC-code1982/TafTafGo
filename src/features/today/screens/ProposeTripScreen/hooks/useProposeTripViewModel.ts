import { useState } from 'react';

import { useTripForm } from './useTripForm';
import type { GroupOption } from '../../../../../components/GroupPicker';
import { keepComingWeeks, toWeekOptions } from '../../../../../components/WeekPicker';
import { FR } from '../../../../../locales';
import {
  useCancelTrip,
  useFullCarPreview,
  useMyGroups,
  useProposeTrip,
  useToday,
  useTrips,
  useUpdateTrip,
} from '../../../../../state';
import { TripChangeKind, type TripChange } from '../../../../../types/tripChange';
import { hasLeft } from '../../../helper';
import {
  areTimesChanged,
  toDayOptions,
  toDefaultDate,
  toEditErrorMessage,
  toPassengerNames,
  toPriceCents,
  toSplitPreviewText,
  toSubmitErrorMessage,
} from '../helper';
import type { ProposeTripViewModel } from '../types';
import {
  toWorkWeeks,
  type GroupId,
  type LocalDate,
  type TripOverview,
  type TripTerms,
  type WorkWeekId,
} from '@taftafgo/domain/types';

interface ProposeTripViewModelParams {
  /** The day to open on, e.g. the one of the trip to change; else the first day not driven yet. */
  initialDate?: LocalDate;
  /** Gets what the server took: a trip offered, changed or cancelled. */
  onDone: (change: TripChange) => void;
}

/** The day and the trip of the form as they were when a change was sent. */
interface SentForm {
  date: LocalDate;
  trip: TripOverview | undefined;
}

/**
 * Logic of the « Je conduis » screen: the day, the group, the times, the seats and the price of
 * the trip, with the split of a full car as the price is typed. On a day the user already drives,
 * the form holds that trip, to change or cancel it. The server takes or refuses each change.
 */
export const useProposeTripViewModel = (
  params: ProposeTripViewModelParams,
): ProposeTripViewModel => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // Read once: a departure that passes while the form is open must not blank it.
  const [openedAt] = useState(() => Date.now());
  const today = useToday(timeZone);
  const myGroups = useMyGroups();
  const proposeTrip = useProposeTrip();
  const updateTrip = useUpdateTrip();
  const cancelTrip = useCancelTrip();
  const [pickedWeekId, setPickedWeekId] = useState<WorkWeekId | undefined>(undefined);
  const [pickedDate, setPickedDate] = useState(params.initialDate);
  const [pickedGroupId, setPickedGroupId] = useState<GroupId | undefined>(undefined);
  const [sentForm, setSentForm] = useState<SentForm | null>(null);

  // A week that is over takes no trip: on a weekend, only the next one is left.
  const weeks =
    today.data === undefined ? [] : keepComingWeeks(toWorkWeeks(today.data), today.data);
  const pickedWeek = weeks.find((week) => week.id === pickedWeekId);
  const dates = weeks.flatMap((week) => week.dates);
  const from = dates[0];
  const to = dates.at(-1);
  const trips = useTrips(from === undefined || to === undefined ? undefined : { from, to });
  const myTrips = (trips.data ?? []).filter((trip) => trip.driver.isMe && !trip.isCancelled);

  // Until the trips of these weeks are known, no day is picked: it could be one already driven.
  const defaultDate =
    today.data === undefined || trips.data === undefined
      ? undefined
      : toDefaultDate(
          pickedWeek?.dates ?? dates,
          today.data,
          myTrips.map((trip) => trip.date),
        );
  const openDate = pickedDate ?? defaultDate;
  const shownWeek =
    pickedWeek ?? weeks.find((week) => week.dates.some((date) => date === openDate)) ?? weeks[0];

  // The trips are loaded again before a change settles: the form stays as it was sent until then,
  // instead of turning into another one while the screen closes.
  // A trip that has left is validated, not changed: the form then stays blank, and the server
  // refuses a second trip that day.
  const form: Partial<SentForm> = sentForm ?? {
    date: openDate,
    trip: myTrips.find((trip) => trip.date === openDate && !hasLeft(trip, openedAt)),
  };
  const selectedDate = form.date;
  const editedTrip = form.trip;

  // Any change makes the refusal of the previous attempt obsolete.
  const resetRefusal = () => {
    for (const mutation of [proposeTrip, updateTrip, cancelTrip]) {
      if (mutation.isError) {
        mutation.reset();
      }
    }
  };

  const tripForm = useTripForm(editedTrip, resetRefusal);
  const fields = tripForm.fields;

  const groups = myGroups.data ?? [];
  const selectedGroupId = pickedGroupId ?? groups[0]?.id;
  const priceCents = toPriceCents(fields.price);
  const fullCarPreview = useFullCarPreview(priceCents, fields.seats);
  const preview =
    priceCents === undefined || fullCarPreview === undefined
      ? undefined
      : toSplitPreviewText(priceCents, fullCarPreview);

  const handleSelectWeek = (weekId: WorkWeekId) => {
    setPickedWeekId(weekId);
    setPickedDate(undefined);
    resetRefusal();
  };

  const handleSelectDay = (dayId: string) => {
    const date = dates.find((d) => d === dayId);
    if (date !== undefined) {
      setPickedDate(date);
      resetRefusal();
    }
  };

  const handleSelectGroup = (groupId: string) => {
    const group = groups.find((g) => g.id === groupId);
    if (group !== undefined) {
      setPickedGroupId(group.id);
      resetRefusal();
    }
  };

  /** Holds the form as it is sent; the callbacks of the change let it go, or hand it over. */
  const holdForm = (date: LocalDate, kind: TripChangeKind) => {
    resetRefusal();
    // A refusal is about this day: the form stays on it, even if it turns out to be driven already.
    setPickedDate(date);
    setSentForm({ date, trip: editedTrip });

    return {
      onError: () => setSentForm(null),
      onSuccess: () => params.onDone({ kind, date }),
    };
  };

  const handleValidForm = (terms: TripTerms) => {
    if (selectedDate === undefined) {
      return;
    }
    if (editedTrip !== undefined) {
      const callbacks = holdForm(selectedDate, TripChangeKind.UPDATED);
      updateTrip.mutate({ tripId: editedTrip.id, terms }, callbacks);

      return;
    }
    if (selectedGroupId !== undefined) {
      const callbacks = holdForm(selectedDate, TripChangeKind.PROPOSED);
      proposeTrip.mutate({ ...terms, groupId: selectedGroupId, date: selectedDate }, callbacks);
    }
  };

  const handleCancelTrip = () => {
    if (selectedDate !== undefined && editedTrip !== undefined) {
      // The passengers named in the alert: the server refuses when someone else is aboard.
      const passengerIds = editedTrip.passengers.map((p) => p.memberId);
      const callbacks = holdForm(selectedDate, TripChangeKind.CANCELLED);
      cancelTrip.mutate({ tripId: editedTrip.id, passengerIds }, callbacks);
    }
  };

  // The group of a trip never changes: the picker then shows that one only.
  const toGroupOptions = (): GroupOption[] => {
    if (groups.length <= 1) {
      return [];
    }
    if (editedTrip !== undefined) {
      return [{ id: editedTrip.groupId, name: editedTrip.groupName, isSelected: true }];
    }

    return groups.map((g) => ({ id: g.id, name: g.name, isSelected: g.id === selectedGroupId }));
  };

  const passengerNames = editedTrip === undefined ? null : toPassengerNames(editedTrip);
  const timesNotice =
    editedTrip !== undefined && passengerNames !== null && areTimesChanged(editedTrip, fields)
      ? FR.editTrip.warnOfTimes(passengerNames)
      : null;
  const loadError =
    trips.data === undefined && trips.isError ? FR.proposeTrip.tripsUnavailable : null;

  return {
    ...fields,
    weeks: weeks.length > 1 ? toWeekOptions(weeks, shownWeek?.id) : [],
    days:
      today.data === undefined
        ? []
        : toDayOptions(shownWeek?.dates ?? [], today.data, selectedDate),
    groups: toGroupOptions(),
    isEditing: editedTrip !== undefined,
    preview,
    timesNotice,
    cancelWarning:
      passengerNames === null
        ? FR.editTrip.cancelAlone
        : FR.editTrip.cancelWithPassengers(passengerNames),
    submitError:
      toEditErrorMessage(updateTrip.error ?? cancelTrip.error) ??
      toSubmitErrorMessage(proposeTrip.error) ??
      loadError,
    isSubmitDisabled:
      trips.data === undefined ||
      selectedDate === undefined ||
      (editedTrip === undefined && selectedGroupId === undefined),
    isSubmitting: proposeTrip.isPending || updateTrip.isPending,
    isCancelling: cancelTrip.isPending,
    onSelectWeek: handleSelectWeek,
    onSelectDay: handleSelectDay,
    onSelectGroup: handleSelectGroup,
    onSubmit: () => tripForm.submit(handleValidForm),
    onCancelTrip: handleCancelTrip,
  };
};
