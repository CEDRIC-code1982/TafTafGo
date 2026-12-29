import { err, errAsync, ok, okAsync } from 'neverthrow';

import {
  createPushNotifications,
  createUnsupportedPushNotifications,
} from '@/services/data/notification';
import { NotificationPermission, type NotificationsService } from '@/services/infra/notifications';
import { DomainErrorCode, NotificationScreen, NotificationStatus } from '@taftafgo/domain/types';

const createFakeNotificationsService = () => ({
  getPermission: jest.fn<
    ReturnType<NotificationsService['getPermission']>,
    Parameters<NotificationsService['getPermission']>
  >(() => okAsync(NotificationPermission.GRANTED)),
  requestPermission: jest.fn<
    ReturnType<NotificationsService['requestPermission']>,
    Parameters<NotificationsService['requestPermission']>
  >(() => okAsync(NotificationPermission.GRANTED)),
  getPushToken: jest.fn<
    ReturnType<NotificationsService['getPushToken']>,
    Parameters<NotificationsService['getPushToken']>
  >(() => okAsync('address-1')),
  stopReceiving: jest.fn<
    ReturnType<NotificationsService['stopReceiving']>,
    Parameters<NotificationsService['stopReceiving']>
  >(() => okAsync(undefined)),
  dismissAll: jest.fn<
    ReturnType<NotificationsService['dismissAll']>,
    Parameters<NotificationsService['dismissAll']>
  >(() => okAsync(undefined)),
  watchResponses: jest.fn<
    ReturnType<NotificationsService['watchResponses']>,
    Parameters<NotificationsService['watchResponses']>
  >(() => ok(() => undefined)),
});

const createPort = () => {
  const notificationsService = createFakeNotificationsService();

  return { notificationsService, port: createPushNotifications({ notificationsService }) };
};

describe('createPushNotifications', () => {
  it.each([
    [NotificationPermission.GRANTED, NotificationStatus.ENABLED],
    [NotificationPermission.ASKABLE, NotificationStatus.ASKABLE],
    [NotificationPermission.BLOCKED, NotificationStatus.BLOCKED],
  ])('says a %s permission in the words of the domain', async (permission, status) => {
    const { notificationsService, port } = createPort();
    notificationsService.getPermission.mockReturnValue(okAsync(permission));
    notificationsService.requestPermission.mockReturnValue(okAsync(permission));

    const current = await port.getStatus();
    const requested = await port.requestPermission();

    expect(current._unsafeUnwrap()).toBe(status);
    expect(requested._unsafeUnwrap()).toBe(status);
  });

  it('gives the address, stops receiving and clears what is displayed', async () => {
    const { notificationsService, port } = createPort();

    const address = await port.getAddress();
    const stopped = await port.stopReceiving();
    const cleared = await port.clearDisplayed();

    expect(address._unsafeUnwrap()).toBe('address-1');
    expect(stopped.isOk()).toBe(true);
    expect(cleared.isOk()).toBe(true);
    expect(notificationsService.stopReceiving).toHaveBeenCalledTimes(1);
    expect(notificationsService.dismissAll).toHaveBeenCalledTimes(1);
  });

  it('keeps the text of the native error out of the domain', async () => {
    const { notificationsService, port } = createPort();
    const failure = { message: 'native text' };
    notificationsService.getPermission.mockReturnValue(errAsync(failure));
    notificationsService.requestPermission.mockReturnValue(errAsync(failure));
    notificationsService.getPushToken.mockReturnValue(errAsync(failure));
    notificationsService.stopReceiving.mockReturnValue(errAsync(failure));
    notificationsService.dismissAll.mockReturnValue(errAsync(failure));
    notificationsService.watchResponses.mockReturnValue(err(failure));

    const results = [
      await port.getStatus(),
      await port.requestPermission(),
      await port.getAddress(),
      await port.stopReceiving(),
      await port.clearDisplayed(),
      port.watchTaps(jest.fn()),
    ];

    for (const result of results) {
      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    }
  });

  describe('watchTaps', () => {
    const tapWith = (data: unknown) => {
      const { notificationsService, port } = createPort();
      const handleTap = jest.fn();
      port.watchTaps(handleTap);
      notificationsService.watchResponses.mock.calls[0]?.[0](data);

      return handleTap;
    };

    it('leads to the day of a trip', () => {
      const handleTap = tapWith({ screen: 'DAY', groupId: 'group-1', date: '2027-01-11' });

      expect(handleTap).toHaveBeenCalledWith({
        screen: NotificationScreen.DAY,
        groupId: 'group-1',
        date: '2027-01-11',
      });
    });

    it('leads to the balances of a group', () => {
      const handleTap = tapWith({ screen: 'BALANCES', groupId: 'group-1' });

      expect(handleTap).toHaveBeenCalledWith({
        screen: NotificationScreen.BALANCES,
        groupId: 'group-1',
      });
    });

    it.each([
      ['no data', undefined],
      ['null', null],
      ['a text', 'DAY'],
      ['an unknown screen', { screen: 'ADMIN', groupId: 'group-1' }],
      ['a day without a date', { screen: 'DAY', groupId: 'group-1' }],
      ['a date that does not exist', { screen: 'DAY', groupId: 'group-1', date: '2027-02-31' }],
      ['no group', { screen: 'BALANCES' }],
      ['an empty group', { screen: 'BALANCES', groupId: '' }],
      ['a group that is not a text', { screen: 'BALANCES', groupId: 12 }],
    ])('leads nowhere with %s', (_case, data) => {
      expect(tapWith(data)).not.toHaveBeenCalled();
    });
  });
});

describe('createUnsupportedPushNotifications', () => {
  it('says so, and gives no address', async () => {
    const port = createUnsupportedPushNotifications();

    const status = await port.getStatus();
    const requested = await port.requestPermission();
    const address = await port.getAddress();

    expect(status._unsafeUnwrap()).toBe(NotificationStatus.UNSUPPORTED);
    expect(requested._unsafeUnwrap()).toBe(NotificationStatus.UNSUPPORTED);
    expect(address.isErr()).toBe(true);
  });

  it('has nothing to stop, to clear nor to watch', async () => {
    const port = createUnsupportedPushNotifications();
    const handleTap = jest.fn();

    const stopped = await port.stopReceiving();
    const cleared = await port.clearDisplayed();
    const stopWatching = port.watchTaps(handleTap)._unsafeUnwrap();
    stopWatching();

    expect(stopped.isOk()).toBe(true);
    expect(cleared.isOk()).toBe(true);
    expect(handleTap).not.toHaveBeenCalled();
  });
});
