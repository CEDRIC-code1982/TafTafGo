import { errAsync, ok, okAsync } from 'neverthrow';

import { toNotificationStatus, toNotificationTarget } from './mappers';
import type { NotificationsService } from '../../infra/notifications';
import {
  DomainErrorCode,
  NotificationStatus,
  type NotificationPortError,
  type PushNotifications,
} from '@taftafgo/domain/types';

export interface PushNotificationsParams {
  notificationsService: NotificationsService;
}

const toPortError = (): NotificationPortError => ({ code: DomainErrorCode.UNEXPECTED });

/** Implements PushNotifications over the notifications of the phone. */
export const createPushNotifications = (params: PushNotificationsParams): PushNotifications => {
  const service = params.notificationsService;

  const getStatus: PushNotifications['getStatus'] = () =>
    service.getPermission().map(toNotificationStatus).mapErr(toPortError);

  const requestPermission: PushNotifications['requestPermission'] = () =>
    service.requestPermission().map(toNotificationStatus).mapErr(toPortError);

  // The module does not say why it failed: no network, or a build without Firebase.
  const getAddress: PushNotifications['getAddress'] = () =>
    service.getPushToken().mapErr(toPortError);

  const stopReceiving: PushNotifications['stopReceiving'] = () =>
    service.stopReceiving().mapErr(toPortError);

  const clearDisplayed: PushNotifications['clearDisplayed'] = () =>
    service.dismissAll().mapErr(toPortError);

  const watchTaps: PushNotifications['watchTaps'] = (onTap) =>
    service
      .watchResponses((data) => {
        const target = toNotificationTarget(data);
        if (target !== null) {
          onTap(target);
        }
      })
      .mapErr(toPortError);

  return { getStatus, requestPermission, getAddress, stopReceiving, clearDisplayed, watchTaps };
};

/** Implements PushNotifications on a phone the server cannot write to: nothing ever arrives. */
export const createUnsupportedPushNotifications = (): PushNotifications => ({
  getStatus: () => okAsync(NotificationStatus.UNSUPPORTED),
  requestPermission: () => okAsync(NotificationStatus.UNSUPPORTED),
  getAddress: () => errAsync(toPortError()),
  stopReceiving: () => okAsync(undefined),
  clearDisplayed: () => okAsync(undefined),
  watchTaps: () => ok(() => undefined),
});
