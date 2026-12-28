/** What useEnableNotificationsViewModel hands to EnableNotificationsView. */
export interface EnableNotificationsViewModel {
  /** What the app would write about. */
  text: string;
  /** From the tap until the user has answered the dialog of the phone. */
  isEnabling: boolean;
  /** Why the notifications could not be turned on, null when there is nothing to say. */
  error: string | null;
  onEnable: () => void;
}
