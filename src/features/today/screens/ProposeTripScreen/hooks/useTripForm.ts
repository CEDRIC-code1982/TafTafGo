import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useController, useForm } from 'react-hook-form';

import {
  DEFAULT_TRIP_FORM,
  TRIP_FORM_SCHEMA,
  parseTime,
  toPriceCents,
  toTripForm,
  type TripForm,
} from '../helper';
import {
  MAX_TRIP_SEATS,
  MIN_TRIP_SEATS,
  type TripOverview,
  type TripTerms,
} from '@taftafgo/domain/types';

/**
 * The fields of the trip form, filled with the trip to edit when there is one, else with the
 * defaults of a new trip. They are filled again when that trip changes or gives way to
 * another one, not each time it is loaded again as it was: what the driver typed stays.
 */
export const useTripForm = (editedTrip: TripOverview | undefined, onChange: () => void) => {
  const passengerCount = editedTrip?.passengers.length ?? 0;
  const isPriceLocked = passengerCount > 0;
  const minSeats = Math.max(MIN_TRIP_SEATS, passengerCount);

  const form = useForm<TripForm>({
    resolver: zodResolver(TRIP_FORM_SCHEMA),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    values: editedTrip === undefined ? DEFAULT_TRIP_FORM : toTripForm(editedTrip),
  });
  const departureField = useController({ control: form.control, name: 'departureTime' });
  const returnField = useController({ control: form.control, name: 'returnTime' });
  const priceField = useController({ control: form.control, name: 'price' });
  const seatsField = useController({ control: form.control, name: 'seats' });
  // A passenger may get in while the form is open: the seats follow.
  const seats = Math.max(seatsField.field.value, minSeats);

  // A passenger may also lock the price while the driver types another one: back to the trip's.
  const resetField = form.resetField;
  useEffect(() => {
    if (isPriceLocked) {
      resetField('price');
    }
  }, [isPriceLocked, resetField]);

  const handleChange = (change: (value: string) => void) => (value: string) => {
    change(value);
    onChange();
  };

  const changeSeats = (change: number) => {
    seatsField.field.onChange(Math.min(MAX_TRIP_SEATS, Math.max(minSeats, seats + change)));
    onChange();
  };

  /** Checks the fields, then hands over the terms of the trip as the server reads them. */
  const submit = (onValid: (terms: TripTerms) => void) => {
    form
      .handleSubmit((values) => {
        const departureTime = parseTime(values.departureTime);
        const returnTime = parseTime(values.returnTime);
        const priceCents = toPriceCents(values.price);
        if (departureTime !== null && returnTime !== null && priceCents !== undefined) {
          onValid({ departureTime, returnTime, priceCents, seats });
        }
      })()
      .catch(() => undefined);
  };

  return {
    fields: {
      departureTime: departureField.field.value,
      returnTime: returnField.field.value,
      isPriceLocked,
      seats,
      isFewerSeatsDisabled: seats <= minSeats,
      isMoreSeatsDisabled: seats >= MAX_TRIP_SEATS,
      price: priceField.field.value,
      departureTimeError: departureField.fieldState.error?.message,
      returnTimeError: returnField.fieldState.error?.message,
      priceError: priceField.fieldState.error?.message,
      onChangeDepartureTime: handleChange(departureField.field.onChange),
      onChangeReturnTime: handleChange(returnField.field.onChange),
      onFewerSeats: () => changeSeats(-1),
      onMoreSeats: () => changeSeats(1),
      onChangePrice: handleChange(priceField.field.onChange),
    },
    submit,
  };
};
