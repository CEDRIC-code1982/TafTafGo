import {
  toNotificationErrorMessage,
  toNotificationItem,
} from '@/features/account/screens/MyAccountScreen/helper';
import { NotificationAction } from '@/features/account/screens/MyAccountScreen/types';
import { FR } from '@/locales';
import { DomainErrorCode, NotificationErrorCode, NotificationStatus } from '@taftafgo/domain/types';

describe('toNotificationItem', () => {
  it('has nothing to say as long as the status is unknown', () => {
    expect(toNotificationItem(undefined)).toBeNull();
  });

  it.each([
    [NotificationStatus.UNSUPPORTED, FR.notifications.statusUnsupported],
    [NotificationStatus.ENABLED, FR.notifications.statusEnabled],
  ])('offers nothing to do when the status is %s', (status, text) => {
    expect(toNotificationItem(status)).toEqual({ text, action: null });
  });

  it('offers to turn the notifications on while the phone can ask', () => {
    expect(toNotificationItem(NotificationStatus.ASKABLE)).toEqual({
      text: FR.notifications.statusOff,
      action: {
        kind: NotificationAction.ENABLE,
        label: FR.notifications.enable,
        accessibilityLabel: FR.notifications.enableLabel,
      },
    });
  });

  it('leads to the settings of the phone once it cannot ask any more', () => {
    expect(toNotificationItem(NotificationStatus.BLOCKED)).toEqual({
      text: FR.notifications.statusBlocked,
      action: {
        kind: NotificationAction.OPEN_SETTINGS,
        label: FR.notifications.openSettings,
        accessibilityLabel: FR.notifications.openSettingsLabel,
      },
    });
  });
});

describe('toNotificationErrorMessage', () => {
  it('has nothing to say without an error', () => {
    expect(toNotificationErrorMessage(null)).toBeNull();
  });

  it('tells a phone the server does not know yet from any other failure', () => {
    expect(
      toNotificationErrorMessage({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.OFFLINE,
      }),
    ).toBe(FR.notifications.notRegistered);
    expect(toNotificationErrorMessage({ code: DomainErrorCode.UNEXPECTED })).toBe(
      FR.notifications.enableFailed,
    );
  });
});
