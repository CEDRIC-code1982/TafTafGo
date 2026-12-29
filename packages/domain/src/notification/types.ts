import type { Result, ResultAsync } from 'neverthrow';

import type { DomainErrorCode, GroupId, LocalDate } from '../shared/types';

/** Where a notification leads once tapped, as the server writes it. */
export const NotificationScreen = {
  /** The trips of one day in one group. */
  DAY: 'DAY',
  /** The balances of one group. */
  BALANCES: 'BALANCES',
} as const;
export type NotificationScreen = (typeof NotificationScreen)[keyof typeof NotificationScreen];

export type NotificationTarget =
  | { screen: typeof NotificationScreen.DAY; groupId: GroupId; date: LocalDate }
  | { screen: typeof NotificationScreen.BALANCES; groupId: GroupId };

export const NotificationStatus = {
  /** This phone cannot receive any notification of the app: nothing to offer. */
  UNSUPPORTED: 'unsupported',
  /**
   * Still to be offered: the phone can show its permission dialog, or it already grants the
   * permission but the user has never tapped « Activer ».
   */
  ASKABLE: 'askable',
  ENABLED: 'enabled',
  /** Refused: only the settings of the phone can change it. */
  BLOCKED: 'blocked',
} as const;
export type NotificationStatus = (typeof NotificationStatus)[keyof typeof NotificationStatus];

export const NotificationErrorCode = {
  /**
   * The permission is granted but the server does not know the phone yet. It is tried again at
   * the next opening of the app, without asking the user anything.
   */
  PHONE_NOT_REGISTERED: 'phoneNotRegistered',
} as const;
export type NotificationErrorCode =
  (typeof NotificationErrorCode)[keyof typeof NotificationErrorCode];

/** What the ports answer when they fail. */
export interface NotificationPortError {
  code: DomainErrorCode;
}

export interface PhoneNotRegisteredError {
  code: typeof NotificationErrorCode.PHONE_NOT_REGISTERED;
  /** Why, e.g. OFFLINE. */
  reason: DomainErrorCode;
}

export type NotificationError = NotificationPortError | PhoneNotRegisteredError;

/**
 * The address the server writes to in order to reach this phone. Anyone who has it can send a
 * notification to the phone: it is never shown nor logged.
 */
export type PushAddress = string;

/** Port to the notifications of the phone. */
export interface PushNotifications {
  /** Reads the permission, without ever showing a dialog. */
  getStatus: () => ResultAsync<NotificationStatus, NotificationPortError>;
  /** Shows the permission dialog when the phone still allows it, and gives the outcome. */
  requestPermission: () => ResultAsync<NotificationStatus, NotificationPortError>;
  getAddress: () => ResultAsync<PushAddress, NotificationPortError>;
  /** The phone stops receiving, until getAddress is called again. */
  stopReceiving: () => ResultAsync<void, NotificationPortError>;
  /** Removes the notifications of the app from the notification drawer. */
  clearDisplayed: () => ResultAsync<void, NotificationPortError>;
  /**
   * Gives each tapped notification exactly once, the one that started the app included.
   * Returns the function that stops watching.
   */
  watchTaps: (
    onTap: (target: NotificationTarget) => void,
  ) => Result<() => void, NotificationPortError>;
}

/**
 * Port to the phones the server writes to. Every call ends within a bounded time, with OFFLINE
 * when the server does not answer: the calls run one after the other, and one that never ended
 * would hold back all the next ones. A call given up must not reach the server later on.
 */
export interface PhoneRepository {
  /** The phone now belongs to the signed-in account, whoever had it before. */
  register: (address: PushAddress) => ResultAsync<void, NotificationPortError>;
  /** Works without a session: the phone of an account that has signed out. */
  unregister: (address: PushAddress) => ResultAsync<void, NotificationPortError>;
}

/** What the phone remembers between two launches. Nothing in it says who uses the phone. */
export interface NotificationRecord {
  /** The permission was offered once: the app does not offer it by itself any more. */
  hasAsked: boolean;
  /**
   * « Activer » was tapped on this phone: nothing is registered before that. The choice is the
   * phone's, not the account's: it outlives a sign-out, and holds for whoever signs in next.
   */
  hasAccepted: boolean;
  /** The address given to the server, or about to be; null when there is none. */
  registeredAddress: PushAddress | null;
  /** The addresses the server may still know and must forget. */
  addressesToRemove: readonly PushAddress[];
  /**
   * The makers of the phone may be keeping an identifier of it up to date. True from before the
   * address is asked for, which may be cut short halfway, until stopReceiving has succeeded.
   */
  isMaybeReceiving: boolean;
}

/** Port to the memory of the device. It outlives the sign-out. */
export interface NotificationMemory {
  /** An empty record when nothing was ever written. */
  read: () => Result<NotificationRecord, NotificationPortError>;
  /** Replaces the whole record at once. */
  write: (record: NotificationRecord) => Result<void, NotificationPortError>;
}

export interface NotificationServiceParams {
  notificationMemory: NotificationMemory;
  phoneRepository: PhoneRepository;
  pushNotifications: PushNotifications;
}

export interface NotificationService {
  /** ENABLED only when the phone grants the permission and the user has tapped « Activer ». */
  getStatus: () => ResultAsync<NotificationStatus, NotificationPortError>;
  /**
   * « Activer »: writes the choice down, asks for the permission, then makes the phone known to
   * the server. A choice that cannot be written down is an error, and nothing is asked. A refusal
   * is not an error: the status says it, and the choice stays, so that granting the permission
   * later in the settings is enough. PHONE_NOT_REGISTERED means granted, but not registered yet.
   */
  enable: () => ResultAsync<NotificationStatus, NotificationError>;
  /** True when the app may offer the notifications by itself: once per phone. */
  isInvitationDue: () => ResultAsync<boolean, NotificationPortError>;
  /** « Plus tard »: the app does not offer the notifications by itself any more. */
  postponeInvitation: () => Result<void, NotificationPortError>;
  /**
   * Brings the registration of the phone in line with its status. Enabled: the registration is
   * renewed. Turned off since the phone was registered: the phone is forgotten, as by
   * forgetPhone. Otherwise, or when the status cannot be read, nothing changes. It never asks for
   * anything. To call with a session only.
   */
  refreshRegistration: () => ResultAsync<void, NotificationError>;
  /**
   * The account leaves this phone: to call before the session closes, or once the account is
   * deleted. Never fails and answers within a few seconds, even offline: what is left to remove
   * is written down for retryPendingRemoval.
   */
  forgetPhone: () => ResultAsync<void, never>;
  /** Finishes the removals that forgetPhone could not. Works without a session. */
  retryPendingRemoval: () => ResultAsync<void, NotificationPortError>;
  /** Gives each tapped notification exactly once; returns the function that stops watching. */
  watchTaps: PushNotifications['watchTaps'];
}
