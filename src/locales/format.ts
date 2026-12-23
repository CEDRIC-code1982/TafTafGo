import type { LocalDate } from '@taftafgo/domain/types';

// A local date has no time zone: read at midnight UTC and formatted in UTC, it keeps its day.
const DAY_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const TIME_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

// An invitation code reads as two blocks of 4 characters.
const CODE_BLOCK_LENGTH = 4;

/** « Vendredi 18 décembre »: the day as screens head it. */
export const formatDayLabel = (date: LocalDate): string => {
  const label = DAY_FORMAT.format(new Date(`${date}T00:00:00Z`));

  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** « 08:02 »: a time of day on the device, e.g. when cached data was loaded. */
export const formatTime = (date: Date): string => {
  return TIME_FORMAT.format(date);
};

/** « 30 décembre »: the day of an instant on the device, e.g. when an invitation expires. */
export const formatDate = (date: Date): string => {
  return DATE_FORMAT.format(date);
};

/** « K7QM-4XRP »: an invitation code, or the start of one, as it reads and is typed. */
export const formatInvitationCode = (code: string): string => {
  if (code.length <= CODE_BLOCK_LENGTH) {
    return code;
  }

  return `${code.slice(0, CODE_BLOCK_LENGTH)}-${code.slice(CODE_BLOCK_LENGTH)}`;
};
