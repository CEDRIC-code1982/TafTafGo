import { z } from 'zod';

import type { DayOption, SplitPreviewText } from './types';
import {
  FR,
  formatDayLabel,
  formatMoney,
  formatNames,
  formatShortWeekday,
} from '../../../../locales';
import {
  DomainErrorCode,
  MAX_TRIP_PRICE_CENTS,
  MIN_TRIP_PRICE_CENTS,
  TripErrorCode,
  addDays,
  compareLocalDates,
  toMoney,
  type FullCarPreview,
  type LocalDate,
  type Money,
  type TripError,
  type TripOverview,
} from '@taftafgo/domain/types';

// Monday to Friday: the days colleagues drive to work.
const WORKDAY_COUNT = 5;
// getUTCDay numbers the days from Sunday (0) to Saturday (6).
const SUNDAY = 0;
const SATURDAY = 6;
const MONDAY = 1;
const DAYS_FROM_SATURDAY_TO_MONDAY = 2;
const DAYS_FROM_SUNDAY_TO_MONDAY = 1;

const CENTS_PER_EURO = 100;
const CENT_DIGITS = 2;
const LAST_HOUR = 23;
const LAST_MINUTE = 59;
const TIME_DIGITS = 2;

// « 8 », « 8,5 », « 8.50 », « 8,50 € »: whole euros, then up to 2 digits of cents.
const PRICE_PATTERN = /^(\d{1,2})(?:[,.](\d{1,2}))?$/;
// « 08:05 », « 8:05 », « 8h05 », « 8h ».
const TIME_PATTERN = /^(\d{1,2})[:hH](\d{2})?$/;

/**
 * The 5 workdays the driver can offer a trip on: this week's, or next week's on a weekend, when
 * this week's are all over.
 */
export const toWeekDates = (today: LocalDate): LocalDate[] => {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  let daysToMonday = MONDAY - weekday;
  if (weekday === SATURDAY) {
    daysToMonday = DAYS_FROM_SATURDAY_TO_MONDAY;
  }
  if (weekday === SUNDAY) {
    daysToMonday = DAYS_FROM_SUNDAY_TO_MONDAY;
  }
  const dates: LocalDate[] = [];
  for (let i = 0; i < WORKDAY_COUNT; i++) {
    const date = addDays(today, daysToMonday + i);
    if (date.isOk()) {
      dates.push(date.value);
    }
  }

  return dates;
};

/**
 * The day picked until the driver picks another: the first one from today on they do not drive
 * yet. When they drive them all, the first one, whose trip opens to be changed.
 */
export const toDefaultDate = (
  dates: LocalDate[],
  today: LocalDate,
  drivenDates: LocalDate[],
): LocalDate | undefined => {
  const comingDates = dates.filter((date) => compareLocalDates(date, today) >= 0);

  return comingDates.find((date) => !drivenDates.includes(date)) ?? comingDates[0];
};

/** The days as their buttons show them. */
export const toDayOptions = (
  dates: LocalDate[],
  today: LocalDate,
  selectedDate: LocalDate | undefined,
): DayOption[] => {
  return dates.map((date) => ({
    id: date,
    weekdayLabel: formatShortWeekday(date),
    dayNumber: String(Number(date.slice(-TIME_DIGITS))),
    accessibilityLabel: formatDayLabel(date),
    isPast: compareLocalDates(date, today) < 0,
    isSelected: date === selectedDate,
  }));
};

/**
 * The price typed, in cents, or null when it does not read as an amount. Euros and cents are
 * read as text and put together by multiplying: no float ever stands for the amount.
 */
export const parsePriceCents = (text: string): number | null => {
  const match = PRICE_PATTERN.exec(text.replace(/[\s€]/g, ''));
  if (match === null) {
    return null;
  }
  const euros = Number(match[1]);
  const cents = Number((match[2] ?? '').padEnd(CENT_DIGITS, '0'));

  return euros * CENTS_PER_EURO + cents;
};

/** The price typed as an amount, when it is one a trip can cost. */
export const toPriceCents = (text: string): Money | undefined => {
  const cents = parsePriceCents(text);
  if (cents === null || cents < MIN_TRIP_PRICE_CENTS || cents > MAX_TRIP_PRICE_CENTS) {
    return undefined;
  }

  return toMoney(cents).unwrapOr(undefined);
};

/** The time typed as the server reads it (« 08:05 »), or null when it is not a time of day. */
export const parseTime = (text: string): string | null => {
  const match = TIME_PATTERN.exec(text.replace(/\s/g, ''));
  if (match === null) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? '0');
  if (hours > LAST_HOUR || minutes > LAST_MINUTE) {
    return null;
  }

  return `${String(hours).padStart(TIME_DIGITS, '0')}:${String(minutes).padStart(TIME_DIGITS, '0')}`;
};

const toPriceIssue = (text: string): string | undefined => {
  if (text.trim() === '') {
    return FR.proposeTrip.priceRequired;
  }
  const cents = parsePriceCents(text);
  if (cents === null) {
    return FR.proposeTrip.priceInvalid;
  }
  if (cents < MIN_TRIP_PRICE_CENTS || cents > MAX_TRIP_PRICE_CENTS) {
    return FR.proposeTrip.priceOutOfRange;
  }

  return undefined;
};

const isComeBackAfterDeparture = (form: { departureTime: string; returnTime: string }) => {
  const departure = parseTime(form.departureTime);
  const comeBack = parseTime(form.returnTime);

  // An invalid time already has its own message.
  return departure === null || comeBack === null || comeBack > departure;
};

/** The fields of the form, checked on submit. The buttons keep the seats within their bounds. */
export const TRIP_FORM_SCHEMA = z
  .object({
    // The trip to change, never shown: two trips on the same terms are still two forms, so that
    // what was typed for one is not kept for the other.
    tripId: z.string().optional(),
    seats: z.int(),
    departureTime: z
      .string()
      .refine((text) => parseTime(text) !== null, FR.proposeTrip.timeInvalid),
    returnTime: z.string().refine((text) => parseTime(text) !== null, FR.proposeTrip.timeInvalid),
    price: z.string().superRefine((text, context) => {
      const message = toPriceIssue(text);
      if (message !== undefined) {
        context.addIssue({ code: 'custom', message });
      }
    }),
  })
  .refine(isComeBackAfterDeparture, {
    path: ['returnTime'],
    message: FR.proposeTrip.comeBackBeforeDeparture,
  });

export type TripForm = z.infer<typeof TRIP_FORM_SCHEMA>;

/** What the form of a new trip starts with. */
export const DEFAULT_TRIP_FORM: TripForm = {
  departureTime: '08:00',
  returnTime: '18:00',
  price: '',
  seats: 3,
};

/** The form filled with a trip to change; the price reads as it would be typed, « 8,00 ». */
export const toTripForm = (trip: TripOverview): TripForm => ({
  tripId: trip.id,
  departureTime: trip.departureTime,
  returnTime: trip.returnTime,
  price: formatMoney(trip.priceCents).replace(/[\s€]/g, ''),
  seats: trip.seats,
});

/** « Claire et Paul »: the passengers to warn, null while nobody is aboard. */
export const toPassengerNames = (trip: TripOverview): string | null => {
  if (trip.passengers.length === 0) {
    return null;
  }

  return formatNames(trip.passengers.map((p) => p.firstName ?? FR.today.formerMember));
};

/** Whether the times typed read as times, other than the ones of the trip. */
export const areTimesChanged = (
  trip: TripOverview,
  form: { departureTime: string; returnTime: string },
): boolean => {
  const departureTime = parseTime(form.departureTime) ?? trip.departureTime;
  const returnTime = parseTime(form.returnTime) ?? trip.returnTime;

  return departureTime !== trip.departureTime || returnTime !== trip.returnTime;
};

/**
 * The split of a full car: « 8,00 € ÷ 4 = 2,00 € chacun, toi compris » when everyone pays the
 * same, « 8,00 € ÷ 3 = 2,67 € par passager, 2,66 € pour toi » when the driver absorbs the cent.
 */
export const toSplitPreviewText = (
  priceCents: Money,
  preview: FullCarPreview,
): SplitPreviewText => {
  const lead = FR.proposeTrip.previewSplit(formatMoney(priceCents), preview.participantCount);
  const passengerShare = formatMoney(preview.passengerShareCents);
  if (preview.isEven) {
    return {
      lead,
      emphasis: FR.proposeTrip.previewEach(passengerShare),
      tail: FR.proposeTrip.previewMeToo,
    };
  }

  return {
    lead,
    emphasis: FR.proposeTrip.previewPerPassenger(passengerShare),
    tail: FR.proposeTrip.previewForMe(formatMoney(preview.driverShareCents)),
  };
};

/** Why the server did not change or cancel the trip, for the banner above the buttons. */
export const toEditErrorMessage = (error: TripError | null): string | null => {
  if (error === null) {
    return null;
  }
  switch (error.code) {
    case TripErrorCode.TRIP_PAST:
      return FR.editTrip.tripPast;
    case TripErrorCode.TRIP_CANCELLED:
    case DomainErrorCode.NOT_FOUND:
      return FR.editTrip.tripGone;
    case TripErrorCode.PRICE_LOCKED:
      return FR.editTrip.priceJustLocked;
    case TripErrorCode.SEATS_TAKEN:
      return FR.editTrip.seatsTaken;
    case TripErrorCode.DEPARTURE_PAST:
      return FR.editTrip.departurePast;
    case TripErrorCode.PASSENGER_JOINED:
      return FR.editTrip.passengerJoined;
    case TripErrorCode.TRIP_VALIDATED:
      return FR.editTrip.tripValidated;
    case DomainErrorCode.FORBIDDEN:
      return FR.editTrip.forbidden;
    case DomainErrorCode.OFFLINE:
      return FR.editTrip.offline;
    default:
      return FR.editTrip.unexpected;
  }
};

/** Why the server did not take the trip, for the banner above the button. */
export const toSubmitErrorMessage = (error: TripError | null): string | null => {
  if (error === null) {
    return null;
  }
  switch (error.code) {
    case TripErrorCode.ALREADY_DRIVING:
      return FR.proposeTrip.alreadyDriving;
    case TripErrorCode.ALREADY_RIDING:
      return FR.proposeTrip.alreadyRiding;
    case TripErrorCode.TRIP_PAST:
      return FR.proposeTrip.tripPast;
    case TripErrorCode.DEPARTURE_PAST:
      return FR.proposeTrip.departurePast;
    case TripErrorCode.PRICE_OUT_OF_RANGE:
      return FR.proposeTrip.priceOutOfRange;
    case DomainErrorCode.FORBIDDEN:
      return FR.proposeTrip.forbidden;
    case DomainErrorCode.OFFLINE:
      return FR.proposeTrip.offline;
    default:
      return FR.proposeTrip.unexpected;
  }
};
