const TIME_VALUE_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const TIME_DIGITS = 2;

// Any winter day does: only its hour and minute are read, and no clock changes on it in France.
const PICKER_YEAR = 2026;
const PICKER_MONTH_INDEX = 0;
const PICKER_DAY = 15;
/** Where the picker opens when the value does not read as a time. */
const FALLBACK_HOUR = 8;

/** The date the native picker opens on: « 08:05 » as the phone's own local time. */
export const toPickerDate = (value: string): Date => {
  const match = TIME_VALUE_PATTERN.exec(value);
  const hour = match === null ? FALLBACK_HOUR : Number(match[1]);
  const minute = match === null ? 0 : Number(match[2]);

  return new Date(PICKER_YEAR, PICKER_MONTH_INDEX, PICKER_DAY, hour, minute);
};

/** « 08:05 »: the hour and minute picked, on 24 hours. */
export const toTimeValue = (date: Date): string => {
  const hour = String(date.getHours()).padStart(TIME_DIGITS, '0');
  const minute = String(date.getMinutes()).padStart(TIME_DIGITS, '0');

  return `${hour}:${minute}`;
};
