/** Who the notifications are offered to: what the app would write about differs. */
export const NotificationAudience = {
  /** Someone who has just taken a seat, or who owes money for past trips. */
  PASSENGER: 'passenger',
  /** Someone who has just offered a trip. */
  DRIVER: 'driver',
} as const;
export type NotificationAudience = (typeof NotificationAudience)[keyof typeof NotificationAudience];
