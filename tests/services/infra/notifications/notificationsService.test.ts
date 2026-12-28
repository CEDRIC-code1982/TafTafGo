import {
  addNotificationResponseReceivedListener,
  clearLastNotificationResponse,
  dismissAllNotificationsAsync,
  getExpoPushTokenAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  requestPermissionsAsync,
  setAutoServerRegistrationEnabledAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  unregisterForNotificationsAsync,
} from 'expo-notifications';

import {
  ChannelImportance,
  createNotificationsService,
  NotificationPermission,
} from '@/services/infra/notifications';

// The module looks for its native side on import, which Jest does not have.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  addNotificationResponseReceivedListener: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
  dismissAllNotificationsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  getLastNotificationResponse: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setAutoServerRegistrationEnabledAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  unregisterForNotificationsAsync: jest.fn(),
}));

const mockAddListener = addNotificationResponseReceivedListener as jest.Mock;
const mockClearLastResponse = clearLastNotificationResponse as jest.Mock;
const mockDismissAll = dismissAllNotificationsAsync as jest.Mock;
const mockGetToken = getExpoPushTokenAsync as jest.Mock;
const mockGetLastResponse = getLastNotificationResponse as jest.Mock;
const mockGetPermissions = getPermissionsAsync as jest.Mock;
const mockRequestPermissions = requestPermissionsAsync as jest.Mock;
const mockSetAutoRegistration = setAutoServerRegistrationEnabledAsync as jest.Mock;
const mockSetChannel = setNotificationChannelAsync as jest.Mock;
const mockSetHandler = setNotificationHandler as jest.Mock;
const mockUnregister = unregisterForNotificationsAsync as jest.Mock;

const GRANTED = { status: 'granted', granted: true, canAskAgain: true };

const createService = () =>
  createNotificationsService({
    channels: [
      { id: 'urgent', name: 'Urgent', importance: ChannelImportance.HIGH },
      { id: 'calm', name: 'Calme', importance: ChannelImportance.DEFAULT },
    ],
  });

const createResponse = (identifier: string, data: unknown, date = 1000) => ({
  notification: { date, request: { identifier, content: { data } } },
});

describe('createNotificationsService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockSetChannel.mockResolvedValue(null);
    mockGetPermissions.mockResolvedValue(GRANTED);
    mockRequestPermissions.mockResolvedValue(GRANTED);
    mockGetToken.mockResolvedValue({ type: 'expo', data: 'address-1' });
    mockSetAutoRegistration.mockResolvedValue(undefined);
    mockUnregister.mockResolvedValue(undefined);
    mockDismissAll.mockResolvedValue(undefined);
    mockAddListener.mockReturnValue({ remove: jest.fn() });
    mockGetLastResponse.mockReturnValue(null);
  });

  describe('while the app is open', () => {
    it('shows the notifications, without a number on the icon', async () => {
      createService();
      const handler = mockSetHandler.mock.calls[0]?.[0] as {
        handleNotification: () => Promise<unknown>;
      };

      await expect(handler.handleNotification()).resolves.toEqual({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      });
    });

    it('is built even when the native module refuses', () => {
      mockSetHandler.mockImplementation(() => {
        throw new Error('no native module');
      });

      expect(() => createService()).not.toThrow();
    });
  });

  describe('getPermission', () => {
    it.each([
      ['allowed', GRANTED, NotificationPermission.GRANTED],
      [
        'never asked',
        { status: 'undetermined', granted: false, canAskAgain: true },
        NotificationPermission.ASKABLE,
      ],
      [
        'refused for good',
        { status: 'denied', granted: false, canAskAgain: false },
        NotificationPermission.BLOCKED,
      ],
      [
        'turned off in the settings, which Android still calls granted',
        { status: 'denied', granted: true, canAskAgain: true },
        NotificationPermission.BLOCKED,
      ],
    ])('reads a permission %s', async (_case, answer, expected) => {
      mockGetPermissions.mockResolvedValue(answer);

      const permission = await createService().getPermission();

      expect(permission._unsafeUnwrap()).toBe(expected);
      expect(mockRequestPermissions).not.toHaveBeenCalled();
    });

    it('gives an error when the module throws before giving a promise', async () => {
      mockGetPermissions.mockImplementation(() => {
        throw new Error('no native module');
      });

      const permission = await createService().getPermission();

      expect(permission._unsafeUnwrapErr()).toEqual({ message: 'no native module' });
    });
  });

  describe('requestPermission', () => {
    it('creates the channels first, without which Android shows no dialog', async () => {
      const permission = await createService().requestPermission();

      expect(permission._unsafeUnwrap()).toBe(NotificationPermission.GRANTED);
      expect(mockSetChannel.mock.calls).toEqual([
        ['urgent', { name: 'Urgent', importance: 6, showBadge: false }],
        ['calm', { name: 'Calme', importance: 5, showBadge: false }],
      ]);
      expect(mockSetChannel.mock.invocationCallOrder[1]).toBeLessThan(
        mockRequestPermissions.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('asks nothing when a channel cannot be created', async () => {
      mockSetChannel.mockRejectedValue('refused');

      const permission = await createService().requestPermission();

      expect(permission._unsafeUnwrapErr()).toEqual({ message: 'refused' });
      expect(mockRequestPermissions).not.toHaveBeenCalled();
    });
  });

  describe('getPushToken', () => {
    it('gives the token, once the channels exist', async () => {
      const token = await createService().getPushToken();

      expect(token._unsafeUnwrap()).toBe('address-1');
      expect(mockSetChannel.mock.invocationCallOrder[1]).toBeLessThan(
        mockGetToken.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('gives an error on a build without Firebase', async () => {
      mockGetToken.mockRejectedValue(new Error('no Firebase'));

      const token = await createService().getPushToken();

      expect(token._unsafeUnwrapErr()).toEqual({ message: 'no Firebase' });
    });
  });

  describe('stopReceiving', () => {
    it('unregisters the phone and stops the module from registering it again', async () => {
      const stopped = await createService().stopReceiving();

      expect(stopped.isOk()).toBe(true);
      expect(mockSetAutoRegistration).toHaveBeenCalledWith(false);
      expect(mockUnregister).toHaveBeenCalledTimes(1);
    });

    it('tries both, and gives the errors of both', async () => {
      mockSetAutoRegistration.mockRejectedValue(new Error('first'));
      mockUnregister.mockRejectedValue(new Error('second'));

      const stopped = await createService().stopReceiving();

      expect(stopped._unsafeUnwrapErr()).toEqual({ message: 'first ; second' });
    });
  });

  it('empties the notification drawer', async () => {
    const dismissed = await createService().dismissAll();

    expect(dismissed.isOk()).toBe(true);
    expect(mockDismissAll).toHaveBeenCalledTimes(1);
  });

  describe('watchResponses', () => {
    const tap = (response: unknown) => {
      const listener = mockAddListener.mock.calls[0]?.[0] as (response: unknown) => void;
      listener(response);
    };

    it('gives the data of a notification tapped while the app runs', () => {
      const handleResponse = jest.fn();
      createService().watchResponses(handleResponse);

      tap(createResponse('1', { screen: 'A' }));

      expect(handleResponse.mock.calls).toEqual([[{ screen: 'A' }]]);
    });

    it('gives the tap that started the app, once, and clears it', () => {
      const response = createResponse('1', { screen: 'A' });
      mockGetLastResponse.mockReturnValue(response);
      const handleResponse = jest.fn();

      createService().watchResponses(handleResponse);
      tap(response);

      expect(handleResponse).toHaveBeenCalledTimes(1);
      expect(mockClearLastResponse).toHaveBeenCalled();
    });

    it('does not give the same tap again to a second watcher', () => {
      mockGetLastResponse.mockReturnValue(createResponse('1', {}));
      const service = createService();
      const handleResponse = jest.fn();

      service.watchResponses(jest.fn());
      service.watchResponses(handleResponse);

      expect(handleResponse).not.toHaveBeenCalled();
    });

    it('gives each of two different taps', () => {
      const handleResponse = jest.fn();
      createService().watchResponses(handleResponse);

      tap(createResponse('1', 'first'));
      tap(createResponse('2', 'second'));

      expect(handleResponse.mock.calls).toEqual([['first'], ['second']]);
    });

    it('gives each of two messages about the same subject, which share their identifier', () => {
      const handleResponse = jest.fn();
      createService().watchResponses(handleResponse);

      tap(createResponse('subject-1', 'first', 1000));
      tap(createResponse('subject-1', 'second', 2000));

      expect(handleResponse.mock.calls).toEqual([['first'], ['second']]);
    });

    it('still gives the taps when the last response can be neither read nor cleared', () => {
      const refuse = () => {
        throw new Error('not available');
      };
      mockGetLastResponse.mockImplementation(refuse);
      mockClearLastResponse.mockImplementation(refuse);
      const handleResponse = jest.fn();

      const watching = createService().watchResponses(handleResponse);
      tap(createResponse('1', 'first'));

      expect(watching.isOk()).toBe(true);
      expect(handleResponse).toHaveBeenCalledWith('first');
    });

    it('stops with the function it returns', () => {
      const remove = jest.fn();
      mockAddListener.mockReturnValue({ remove });

      createService().watchResponses(jest.fn())._unsafeUnwrap()();

      expect(remove).toHaveBeenCalledTimes(1);
    });

    it('gives an error when the module cannot listen', () => {
      mockAddListener.mockImplementation(() => {
        throw new Error('no native module');
      });

      const watching = createService().watchResponses(jest.fn());

      expect(watching._unsafeUnwrapErr()).toEqual({ message: 'no native module' });
    });
  });
});
