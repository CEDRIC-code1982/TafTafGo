import { z } from 'zod';

import type { DayOption, SplitPreviewText } from './types';
import { FR, formatDayLabel, formatMoney, formatShortWeekday } from '../../../../locales';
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

/** The day picked until the driver picks another: today, or the first workday to come. */
export const toDefaultDate = (dates: LocalDate[], today: LocalDate): LocalDate | undefined => {
  return dates.find((date) => compareLocalDates(date, today) >= 0);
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

/** The fields of the form, checked on submit. */
export const PROPOSE_TRIP_FORM_SCHEMA = z
  .object({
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

export type ProposeTripForm = z.infer<typeof PROPOSE_TRIP_FORM_SCHEMA>;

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
