import { focusManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, ok, okAsync, ResultAsync, type Result } from 'neverthrow';

import {
  aLocalDate,
  aSession,
  createFakeAuthService,
  createFakeServices,
  createMemoryStorage,
  createStateWrapper,
} from '../../utils/fakeServices';
import { useNotificationRegistration, useSignOut } from '@/state';
import {
  DomainErrorCode,
  NotificationErrorCode,
  NotificationStatus,
  type NotificationError,
} from '@taftafgo/domain/types';

/** A phone where someone is signed in, with the notifications allowed. */
const createPhone = () => {
  const authService = createFakeAuthService();
  authService.getSession.mockReturnValue(okAsync(aSession()));
  const clock = { today: jest.fn(() => ok(aLocalDate('2026-12-18'))) };
  const services = createFakeServices(clock, createMemoryStorage(), authService);
  const notificationService = jest.mocked(services.notificationService);
  notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ENABLED));

  return { authService, clock, notificationService, wrapper: createStateWrapper(services) };
};

/** The app goes to the background, then comes back. */
const comeBack = () =>
  act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });

describe('useNotificationRegistration', () => {
  afterEach(() => focusManager.setFocused(undefined));

  it('registers the phone at launch, then finishes the removals left', async () => {
    const { notificationService, wrapper } = createPhone();

    await renderHook(() => useNotificationRegistration(), { wrapper });

    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));
    expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(1);
    expect(notificationService.forgetPhone).not.toHaveBeenCalled();
    expect(notificationService.enable).not.toHaveBeenCalled();
  });

  it('registers once a day, however often the app is opened', async () => {
    const { clock, notificationService, wrapper } = createPhone();
    await renderHook(() => useNotificationRegistration(), { wrapper });
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));

    await comeBack();

    // The removals left are tried each time, whatever the registration.
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(2));
    expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(1);

    clock.today.mockReturnValue(ok(aLocalDate('2026-12-19')));
    await comeBack();

    await waitFor(() => expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(2));
  });

  it('tries again at the next opening when the registration failed', async () => {
    const { notificationService, wrapper } = createPhone();
    notificationService.refreshRegistration.mockReturnValueOnce(
      errAsync({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.OFFLINE,
      }),
    );
    await renderHook(() => useNotificationRegistration(), { wrapper });
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));

    await comeBack();

    await waitFor(() => expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(2));
  });

  it('registers as soon as the permission is given in the settings of the phone', async () => {
    const { notificationService, wrapper } = createPhone();
    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
    await renderHook(() => useNotificationRegistration(), { wrapper });
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));
    // The service is asked all the same: it is the one that forgets a registered phone.
    expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(1);

    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    await comeBack();

    await waitFor(() => expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(2));
  });

  it('notices the notifications turned off the very day the phone was registered', async () => {
    const { notificationService, wrapper } = createPhone();
    await renderHook(() => useNotificationRegistration(), { wrapper });
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));

    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
    await comeBack();

    await waitFor(() => expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(2));

    // Turned back on the same day: the phone is registered again without waiting for tomorrow.
    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    await comeBack();

    await waitFor(() => expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(3));
  });

  it.each([NotificationStatus.ENABLED, NotificationStatus.BLOCKED])(
    'adds nothing when the app comes back during a check, with the status %s',
    async (status) => {
      const { notificationService, wrapper } = createPhone();
      notificationService.getStatus.mockReturnValue(okAsync(status));
      let endRefresh: () => void = () => undefined;
      const refresh = new Promise<Result<void, NotificationError>>((resolve) => {
        endRefresh = () => resolve(ok(undefined));
      });
      notificationService.refreshRegistration.mockReturnValueOnce(new ResultAsync(refresh));
      await renderHook(() => useNotificationRegistration(), { wrapper });
      await waitFor(() => expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(1));

      await comeBack();
      await comeBack();

      expect(notificationService.getStatus).toHaveBeenCalledTimes(1);
      expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(1);
      expect(notificationService.retryPendingRemoval).not.toHaveBeenCalled();

      await act(async () => endRefresh());
      await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));

      // The next opening catches up.
      await comeBack();

      await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(2));
      expect(notificationService.getStatus).toHaveBeenCalledTimes(2);
    },
  );

  it('only finishes the removals left when the permission cannot be read', async () => {
    const { notificationService, wrapper } = createPhone();
    notificationService.getStatus.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    await renderHook(() => useNotificationRegistration(), { wrapper });

    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));
    expect(notificationService.refreshRegistration).not.toHaveBeenCalled();
    expect(notificationService.forgetPhone).not.toHaveBeenCalled();
  });

  it('forgets the phone when nobody is signed in', async () => {
    const { authService, notificationService, wrapper } = createPhone();
    authService.getSession.mockReturnValue(okAsync(null));

    await renderHook(() => useNotificationRegistration(), { wrapper });

    await waitFor(() => expect(notificationService.forgetPhone).toHaveBeenCalledTimes(1));
    expect(notificationService.refreshRegistration).not.toHaveBeenCalled();
  });

  it('only finishes the removals left when the session cannot be read', async () => {
    const { authService, notificationService, wrapper } = createPhone();
    authService.getSession.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    await renderHook(() => useNotificationRegistration(), { wrapper });

    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));
    expect(notificationService.refreshRegistration).not.toHaveBeenCalled();
    expect(notificationService.forgetPhone).not.toHaveBeenCalled();
  });

  it('does not register a phone that is being left', async () => {
    const { authService, clock, notificationService, wrapper } = createPhone();
    const { result } = await renderHook(
      () => {
        useNotificationRegistration();

        return useSignOut();
      },
      { wrapper },
    );
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));
    // A sign-out that never ends, and a new day: only the departure can hold the renewal back.
    authService.signOut.mockReturnValue(new ResultAsync(new Promise(() => undefined)));
    clock.today.mockReturnValue(ok(aLocalDate('2026-12-19')));
    await act(async () => {
      result.current.mutate();
    });

    await comeBack();

    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(2));
    expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(1);
  });

  it('registers again the same day after a sign-out that failed', async () => {
    const { authService, notificationService, wrapper } = createPhone();
    const { result } = await renderHook(
      () => {
        useNotificationRegistration();

        return useSignOut();
      },
      { wrapper },
    );
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));
    // The sign-out has made the server forget the phone, and could not register it again.
    authService.signOut.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));
    notificationService.refreshRegistration.mockReturnValueOnce(
      errAsync({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.OFFLINE,
      }),
    );
    await act(async () => {
      result.current.mutate();
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(2);

    await comeBack();

    await waitFor(() => expect(notificationService.refreshRegistration).toHaveBeenCalledTimes(3));
  });

  it('stops listening once unmounted', async () => {
    const { notificationService, wrapper } = createPhone();
    const { unmount } = await renderHook(() => useNotificationRegistration(), { wrapper });
    await waitFor(() => expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1));

    await unmount();
    await comeBack();

    expect(notificationService.retryPendingRemoval).toHaveBeenCalledTimes(1);
  });
});
