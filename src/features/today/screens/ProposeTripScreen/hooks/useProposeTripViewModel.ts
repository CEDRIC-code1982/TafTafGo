import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';

import { useFullCarPreview, useMyGroups, useProposeTrip, useToday } from '../../../../../state';
import {
  PROPOSE_TRIP_FORM_SCHEMA,
  parseTime,
  toDayOptions,
  toDefaultDate,
  toPriceCents,
  toSplitPreviewText,
  toSubmitErrorMessage,
  toWeekDates,
  type ProposeTripForm,
} from '../helper';
import type { ProposeTripViewModel } from '../types';
import {
  MAX_TRIP_SEATS,
  MIN_TRIP_SEATS,
  type GroupId,
  type LocalDate,
} from '@taftafgo/domain/types';

const DEFAULT_SEATS = 3;
const DEFAULT_FORM: ProposeTripForm = { departureTime: '08:00', returnTime: '18:00', price: '' };

/**
 * Logic of the « Je conduis » screen: the day, the group, the times, the seats and the price of
 * the trip, with the split of a full car as the price is typed. The server takes or refuses the
 * trip; once taken, `onProposed` gets its day.
 */
export const useProposeTripViewModel = (
  onProposed: (date: LocalDate) => void,
): ProposeTripViewModel => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const myGroups = useMyGroups();
  const proposeTrip = useProposeTrip();
  const [pickedDate, setPickedDate] = useState<LocalDate | undefined>(undefined);
  const [pickedGroupId, setPickedGroupId] = useState<GroupId | undefined>(undefined);
  const [seats, setSeats] = useState(DEFAULT_SEATS);
  const form = useForm<ProposeTripForm>({
    resolver: zodResolver(PROPOSE_TRIP_FORM_SCHEMA),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: DEFAULT_FORM,
  });
  const departureField = useController({ control: form.control, name: 'departureTime' });
  const returnField = useController({ control: form.control, name: 'returnTime' });
  const priceField = useController({ control: form.control, name: 'price' });

  const dates = today.data === undefined ? [] : toWeekDates(today.data);
  const selectedDate =
    pickedDate ?? (today.data === undefined ? undefined : toDefaultDate(dates, today.data));
  const groups = myGroups.data ?? [];
  const selectedGroupId = pickedGroupId ?? groups[0]?.id;
  const priceCents = toPriceCents(priceField.field.value);
  const fullCarPreview = useFullCarPreview(priceCents, seats);
  const preview =
    priceCents === undefined || fullCarPreview === undefined
      ? undefined
      : toSplitPreviewText(priceCents, fullCarPreview);

  // Any change makes the refusal of the previous attempt obsolete.
  const resetRefusal = () => {
    if (proposeTrip.isError) {
      proposeTrip.reset();
    }
  };

  const handleChange = (onChange: (value: string) => void) => (value: string) => {
    onChange(value);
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

  const handleChangeSeats = (change: number) => {
    setSeats(Math.min(MAX_TRIP_SEATS, Math.max(MIN_TRIP_SEATS, seats + change)));
    resetRefusal();
  };

  const handleSubmit = () => {
    form
      .handleSubmit((values) => {
        const departureTime = parseTime(values.departureTime);
        const returnTime = parseTime(values.returnTime);
        const price = toPriceCents(values.price);
        if (
          selectedDate === undefined ||
          selectedGroupId === undefined ||
          departureTime === null ||
          returnTime === null ||
          price === undefined
        ) {
          return;
        }
        const date = selectedDate;
        proposeTrip.mutate(
          { groupId: selectedGroupId, date, departureTime, returnTime, priceCents: price, seats },
          { onSuccess: () => onProposed(date) },
        );
      })()
      .catch(() => undefined);
  };

  const groupOptions =
    groups.length > 1
      ? groups.map((g) => ({ id: g.id, name: g.name, isSelected: g.id === selectedGroupId }))
      : [];

  return {
    days: today.data === undefined ? [] : toDayOptions(dates, today.data, selectedDate),
    groups: groupOptions,
    departureTime: departureField.field.value,
    returnTime: returnField.field.value,
    seats,
    isFewerSeatsDisabled: seats <= MIN_TRIP_SEATS,
    isMoreSeatsDisabled: seats >= MAX_TRIP_SEATS,
    price: priceField.field.value,
    preview,
    departureTimeError: departureField.fieldState.error?.message,
    returnTimeError: returnField.fieldState.error?.message,
    priceError: priceField.fieldState.error?.message,
    submitError: toSubmitErrorMessage(proposeTrip.error),
    isSubmitDisabled: selectedDate === undefined || selectedGroupId === undefined,
    isSubmitting: proposeTrip.isPending,
    onSelectDay: handleSelectDay,
    onSelectGroup: handleSelectGroup,
    onChangeDepartureTime: handleChange(departureField.field.onChange),
    onChangeReturnTime: handleChange(returnField.field.onChange),
    onFewerSeats: () => handleChangeSeats(-1),
    onMoreSeats: () => handleChangeSeats(1),
    onChangePrice: handleChange(priceField.field.onChange),
    onSubmit: handleSubmit,
  };
};
