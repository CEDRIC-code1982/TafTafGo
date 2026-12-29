import type { Result, ResultAsync } from 'neverthrow';

export const ChannelImportance = {
  /** Sounds and shows over the screen in use. */
  HIGH: 'high',
  /** Sounds, but stays in the notification drawer. */
  DEFAULT: 'default',
} as const;
export type ChannelImportance = (typeof ChannelImportance)[keyof typeof ChannelImportance];

/** An Android category of notifications, that the user can silence on its own in the settings. */
export interface NotificationChannel {
  /** The id the sender puts in the message. */
  id: string;
  /** The name shown in the settings of the phone. */
  name: string;
  /** Read by Android when the channel is created: only the user can change it afterwards. */
  importance: ChannelImportance;
}

export interface NotificationsServiceParams {
  channels: readonly NotificationChannel[];
}

export interface NotificationsError {
  /** The text of the error the native module raised. */
  message: string;
}

export const NotificationPermission = {
  GRANTED: 'granted',
  /** The system can still show its dialog. */
  ASKABLE: 'askable',
  /** Only the settings of the phone can change it. */
  BLOCKED: 'blocked',
} as const;
export type NotificationPermission =
  (typeof NotificationPermission)[keyof typeof NotificationPermission];

/** Generic access to the push notifications of the phone: knows nothing of what they say. */
export interface NotificationsService {
  getPermission: () => ResultAsync<NotificationPermission, NotificationsError>;
  requestPermission: () => ResultAsync<NotificationPermission, NotificationsError>;
  /** The Expo token of this phone. Needs the network the first time. */
  getPushToken: () => ResultAsync<string, NotificationsError>;
  /** The phone stops receiving until getPushToken is called again. */
  stopReceiving: () => ResultAsync<void, NotificationsError>;
  dismissAll: () => ResultAsync<void, NotificationsError>;
  /**
   * Gives the data of each tapped notification once, the one that started the app included.
   * The data comes from outside: it is not checked here. Returns the function that stops.
   */
  watchResponses: (onResponse: (data: unknown) => void) => Result<() => void, NotificationsError>;
}
