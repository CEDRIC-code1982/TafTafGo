import {
  BalanceDirection,
  type LocalDate,
  type LocalMonth,
  type Money,
} from '@taftafgo/domain/types';

// A local date has no time zone: read at midnight UTC and formatted in UTC, it keeps its day.
const DAY_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const SHORT_WEEKDAY_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  timeZone: 'UTC',
});

const DAY_AND_MONTH_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const MONTH_FORMAT = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' });

// The year and the month of a local date: « 2026-12 ».
const MONTH_LENGTH = 7;

// The year of a local date or month: « 2026 ».
const YEAR_LENGTH = 4;

const TIME_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

// Whole euros only: the cents are appended as written, never computed.
const EURO_FORMAT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

// Cents shown after the comma, always 2 digits.
const CENT_DIGITS = 2;

// A no-break space keeps the euro sign on the line of its amount.
const EURO_SIGN = '\u00a0€';

// The typographic minus (U+2212) is as wide as the plus: amounts stay aligned in a column.
const SIGN_BY_DIRECTION: Record<BalanceDirection, string> = {
  [BalanceDirection.OWES]: '\u2212',
  [BalanceDirection.IS_OWED]: '+',
  [BalanceDirection.EVEN]: '',
};

// « avril », « août » and « octobre »: the only months « de » is elided before.
const STARTS_WITH_VOWEL = /^[ao]/;

// An invitation code reads as two blocks of 4 characters.
const CODE_BLOCK_LENGTH = 4;

const capitalize = (label: string): string => label.charAt(0).toUpperCase() + label.slice(1);

const formatDayAndMonth = (date: LocalDate): string =>
  DAY_AND_MONTH_FORMAT.format(new Date(`${date}T00:00:00Z`));

/** « 4 »: the day of the month, without a leading zero. */
export const formatDayNumber = (date: LocalDate): string =>
  String(new Date(`${date}T00:00:00Z`).getUTCDate());

/** « Vendredi 18 décembre »: the day as screens head it. */
export const formatDayLabel = (date: LocalDate): string => {
  return capitalize(DAY_FORMAT.format(new Date(`${date}T00:00:00Z`)));
};

/** « lun »: the short weekday of a date, as a day picker shows it, without the abbreviation dot. */
export const formatShortWeekday = (date: LocalDate): string => {
  return SHORT_WEEKDAY_FORMAT.format(new Date(`${date}T00:00:00Z`)).replace('.', '');
};

/** « vendredi 18 décembre »: the day inside a sentence. */
export const formatDayInSentence = (date: LocalDate): string => {
  return DAY_FORMAT.format(new Date(`${date}T00:00:00Z`));
};

/** « Du 14 au 18 décembre », or « Du 28 décembre au 1 janvier » across two months. */
export const formatDayRange = (from: LocalDate, to: LocalDate): string => {
  const isSameMonth = from.slice(0, MONTH_LENGTH) === to.slice(0, MONTH_LENGTH);
  const start = isSameMonth ? formatDayNumber(from) : formatDayAndMonth(from);

  return `Du ${start} au ${formatDayAndMonth(to)}`;
};

/** « 03/11/2026 »: a day in figures, as a document lists it. */
export const formatNumericDate = (date: LocalDate): string => date.split('-').reverse().join('/');

/**
 * « décembre »: the name of a month inside a sentence. Given today, « novembre 2025 » for a month
 * of another year: two months of November would look the same without it.
 */
export const formatMonth = (month: LocalMonth, today?: LocalDate): string => {
  const name = MONTH_FORMAT.format(new Date(`${month}-01T00:00:00Z`));
  const year = month.slice(0, YEAR_LENGTH);
  if (today === undefined || today.slice(0, YEAR_LENGTH) === year) {
    return name;
  }

  return `${name} ${year}`;
};

/** « Décembre »: the name of a month at the start of a line, with its year as in formatMonth. */
export const formatMonthLabel = (month: LocalMonth, today?: LocalDate): string =>
  capitalize(formatMonth(month, today));

/** « Novembre 2026 »: a month always with its year, as a document that is kept heads it. */
export const formatMonthAndYear = (month: LocalMonth): string =>
  `${formatMonthLabel(month)} ${month.slice(0, YEAR_LENGTH)}`;

/**
 * « de novembre », « d’avril »: a month as the complement of a noun, elided before a vowel, with
 * its year as in formatMonth.
 */
export const formatOfMonth = (month: LocalMonth, today?: LocalDate): string => {
  const name = formatMonth(month, today);

  return STARTS_WITH_VOWEL.test(name) ? `d’${name}` : `de ${name}`;
};

/** « 1er janvier »: the day a month closes, the first one of the next month. */
export const formatClosingDay = (month: LocalMonth): string => {
  const closingDay = new Date(`${month}-01T00:00:00Z`);
  closingDay.setUTCMonth(closingDay.getUTCMonth() + 1);

  return `1er ${MONTH_FORMAT.format(closingDay)}`;
};

/** « 08:02 »: a time of day on the device, e.g. when cached data was loaded. */
export const formatTime = (date: Date): string => {
  return TIME_FORMAT.format(date);
};

/** « 30 décembre »: the day of an instant on the device, e.g. when an invitation expires. */
export const formatDate = (date: Date): string => {
  return DATE_FORMAT.format(date);
};

/**
 * « 8,00 € »: an amount in cents, for display only. The digits are split as text rather than
 * divided, so that no float ever stands for an amount (cents rule).
 */
export const formatMoney = (amount: Money): string => {
  const digits = String(amount).padStart(CENT_DIGITS + 1, '0');
  const euros = Number(digits.slice(0, -CENT_DIGITS));
  const cents = digits.slice(-CENT_DIGITS);

  return `${EURO_FORMAT.format(euros)},${cents}${EURO_SIGN}`;
};

/**
 * « −2,67 € » for what the user owes, « +5,34 € » for what they are owed, « 0,00 € » for neither.
 */
export const formatSignedMoney = (amount: Money, direction: BalanceDirection): string => {
  const money = formatMoney(amount);
  if (amount === 0) {
    return money;
  }

  return `${SIGN_BY_DIRECTION[direction]}${money}`;
};

/** « Claire », « Claire et Paul », « Claire, Paul et Zoé »: names inside a sentence. */
export const formatNames = (names: readonly string[]): string => {
  const last = names.at(-1) ?? '';
  if (names.length < 2) {
    return last;
  }

  return `${names.slice(0, -1).join(', ')} et ${last}`;
};

/** « K7QM-4XRP »: an invitation code, or the start of one, as it reads and is typed. */
export const formatInvitationCode = (code: string): string => {
  if (code.length <= CODE_BLOCK_LENGTH) {
    return code;
  }

  return `${code.slice(0, CODE_BLOCK_LENGTH)}-${code.slice(CODE_BLOCK_LENGTH)}`;
};
