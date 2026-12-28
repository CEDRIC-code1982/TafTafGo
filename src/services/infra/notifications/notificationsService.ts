import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  clearLastNotificationResponse,
  dismissAllNotificationsAsync,
  getExpoPushTokenAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  PermissionStatus,
  requestPermissionsAsync,
  setAutoServerRegistrationEnabledAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  unregisterForNotificationsAsync,
  type NotificationPermissionsStatus,
  type NotificationResponse,
} from 'expo-notifications';
import { Result, ResultAsync } from 'neverthrow';

import {
  ChannelImportance,
  NotificationPermission,
  type NotificationsError,
  type NotificationsService,
  type NotificationsServiceParams,
} from './types';

const ANDROID_IMPORTANCES: Record<ChannelImportance, AndroidImportance> = {
  [ChannelImportance.HIGH]: AndroidImportance.HIGH,
  [ChannelImportance.DEFAULT]: AndroidImportance.DEFAULT,
};

const toNotificationsError = (cause: unknown): NotificationsError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

const toPermission = (permission: NotificationPermissionsStatus): NotificationPermission => {
  // The status, and not `granted`: on Android 13 and later, `granted` stays true once the user
  // has turned the notifications off in the settings of the phone.
  if (permission.status === PermissionStatus.GRANTED) {
    return NotificationPermission.GRANTED;
  }
  // In that same case no dialog shows any more, whatever `canAskAgain` says.
  if (permission.granted || !permission.canAskAgain) {
    return NotificationPermission.BLOCKED;
  }

  return NotificationPermission.ASKABLE;
};

/** Implements the push notifications with expo-notifications, the only file that imports it. */
export const createNotificationsService = (
  params: NotificationsServiceParams,
): NotificationsService => {
  // The native module may be missing or refuse (Expo Go, build without Firebase): no exception
  // leaves this service, not even one thrown before the promise exists.
  const attempt = <T>(call: () => Promise<T>): ResultAsync<T, NotificationsError> =>
    ResultAsync.fromPromise(
      Promise.resolve().then(() => call()),
      toNotificationsError,
    );

  // While the app is open, the system shows nothing by itself: it asks here. Without a handler
  // the notification would be lost. A failure only means that it is not shown.
  const showWhileOpen = Result.fromThrowable(() => {
    setNotificationHandler({
      handleNotification: () =>
        Promise.resolve({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
    });
  }, toNotificationsError);
  showWhileOpen();

  // The channels must exist before the first notification reaches them, and Android 13 and later
  // show the permission dialog only to an app that has one. Creating a channel again changes
  // nothing but its name.
  const createChannels = (): ResultAsync<void, NotificationsError> =>
    attempt(async () => {
      for (const channel of params.channels) {
        await setNotificationChannelAsync(channel.id, {
          name: channel.name,
          importance: ANDROID_IMPORTANCES[channel.importance],
          showBadge: false,
        });
      }
    });

  const getPermission: NotificationsService['getPermission'] = () =>
    attempt(() => getPermissionsAsync()).map(toPermission);

  const requestPermission: NotificationsService['requestPermission'] = () =>
    createChannels()
      .andThen(() => attempt(() => requestPermissionsAsync()))
      .map(toPermission);

  // The EAS project the token belongs to is the one of the app config, which the module reads
  // by itself.
  const getPushToken: NotificationsService['getPushToken'] = () =>
    createChannels()
      .andThen(() => attempt(() => getExpoPushTokenAsync()))
      .map((token) => token.data);

  // Asking for a token makes the module renew it by itself at each launch. Without turning that
  // off, the next launch would make the phone reachable again.
  const stopReceiving: NotificationsService['stopReceiving'] = () =>
    ResultAsync.combineWithAllErrors([
      attempt(() => setAutoServerRegistrationEnabledAsync(false)),
      attempt(() => unregisterForNotificationsAsync()),
    ])
      .map(() => undefined)
      .mapErr((errors) => ({ message: errors.map((error) => error.message).join(' ; ') }));

  const dismissAll: NotificationsService['dismissAll'] = () =>
    attempt(() => dismissAllNotificationsAsync());

  // The module keeps the last response, across a reload of the app too: once read, it is
  // cleared. A module that cannot do it gives the response again, which is not worth failing.
  const clearLastResponse = Result.fromThrowable(
    () => clearLastNotificationResponse(),
    toNotificationsError,
  );

  const readLastResponse = Result.fromThrowable(
    () => getLastNotificationResponse(),
    toNotificationsError,
  );

  // The same tap may both be kept as the last response and be given to the listener. The
  // identifier alone does not tell two taps apart: on Android it is the tag of the message, which
  // every message about the same subject shares. The date it was sent at does.
  let lastResponseKey: string | null = null;

  const watchResponses: NotificationsService['watchResponses'] = (onResponse) => {
    const handleResponse = (response: NotificationResponse) => {
      clearLastResponse();
      const { date, request } = response.notification;
      const responseKey = `${request.identifier}|${date}`;
      if (responseKey === lastResponseKey) {
        return;
      }
      lastResponseKey = responseKey;
      onResponse(request.content.data);
    };

    const subscribe = Result.fromThrowable(
      () => addNotificationResponseReceivedListener(handleResponse),
      toNotificationsError,
    );

    // Subscribed first: a tap that arrives between the two calls is not lost.
    return subscribe().map((subscription) => {
      const startingResponse = readLastResponse().unwrapOr(null);
      if (startingResponse !== null) {
        handleResponse(startingResponse);
      }

      return () => subscription.remove();
    });
  };

  return {
    getPermission,
    requestPermission,
    getPushToken,
    stopReceiving,
    dismissAll,
    watchResponses,
  };
};
