import type { LocalDate } from '@taftafgo/domain/types';

// A local date has no time zone: read at midnight UTC and formatted in UTC, it keeps its day.
const DAY_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const TIME_FORMAT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** « Vendredi 18 décembre »: the day as screens head it. */
export const formatDayLabel = (date: LocalDate): string => {
  const label = DAY_FORMAT.format(new Date(`${date}T00:00:00Z`));

  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** « 08:02 »: a time of day on the device, e.g. when cached data was loaded. */
export const formatTime = (date: Date): string => {
  return TIME_FORMAT.format(date);
};
