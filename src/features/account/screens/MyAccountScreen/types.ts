/** What a tap on the button of the « Notifications » line does. */
export const NotificationAction = {
  /** Shows the permission dialog of the phone. */
  ENABLE: 'enable',
  /** The dialog cannot show any more: only the settings of the phone can change the answer. */
  OPEN_SETTINGS: 'openSettings',
} as const;
export type NotificationAction = (typeof NotificationAction)[keyof typeof NotificationAction];

/** The « Notifications » line, ready to display. */
export interface NotificationItem {
  /** Whether this phone receives them. */
  text: string;
  /** What the user can do about it, null when there is nothing to do. */
  action: NotificationItemAction | null;
}

export interface NotificationItemAction {
  kind: NotificationAction;
  label: string;
  /** Says on its own what the button does, away from the title of the line. */
  accessibilityLabel: string;
}

export interface MyAccountViewModel {
  /** The address the user signs in with. */
  email: string;
  isSigningOut: boolean;
  /** Null as long as the phone has not said whether it receives notifications. */
  notificationItem: NotificationItem | null;
  /** From the tap on « Activer » until the user has answered the dialog of the phone. */
  isEnablingNotifications: boolean;
  /** Why the last action failed, whichever it was, or null. */
  error: string | null;
  onSignOut: () => void;
  onOpenPrivacyPolicy: () => void;
  onOpenTerms: () => void;
  /** Opens a message to complete in the mail app of the phone. */
  onReport: () => void;
  onEnableNotifications: () => void;
  onOpenPhoneSettings: () => void;
}
