import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';
import { Linking } from 'react-native';

import { aSession, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { PRIVACY_POLICY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/core/webPages';
import { useMyAccountViewModel } from '@/features/account/screens/MyAccountScreen/hooks/useMyAccountViewModel';
import { FR } from '@/locales';
import { DomainErrorCode, NotificationErrorCode, NotificationStatus } from '@taftafgo/domain/types';

const renderViewModel = async (status: NotificationStatus = NotificationStatus.UNSUPPORTED) => {
  const state = createAccountStateWrapper();
  state.notificationService.getStatus.mockReturnValue(okAsync(status));
  const { result } = await renderHook(() => useMyAccountViewModel(), { wrapper: state.wrapper });
  await waitFor(() => expect(result.current.email).toBe(aSession().email));

  return { ...state, result };
};

describe('useMyAccountViewModel', () => {
  it('gives the address of the session', async () => {
    const { result } = await renderViewModel();

    expect(result.current).toMatchObject({ isSigningOut: false, error: null });
  });

  it('signs out', async () => {
    const { authService, result } = await renderViewModel();

    await act(async () => {
      result.current.onSignOut();
    });

    await waitFor(() => expect(authService.signOut).toHaveBeenCalledTimes(1));
  });

  it('says why the sign-out failed', async () => {
    const { authService, result } = await renderViewModel();
    authService.signOut.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(async () => {
      result.current.onSignOut();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.account.offline));
    expect(result.current.isSigningOut).toBe(false);
  });

  it('opens the privacy policy, and says when it could not', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const { result } = await renderViewModel();

    await act(async () => {
      result.current.onOpenPrivacyPolicy();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.privacy.openFailed));
    expect(openURL).toHaveBeenCalledWith(PRIVACY_POLICY_URL);
    openURL.mockRestore();
  });

  it('opens the terms of use, and says when it could not', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const { result } = await renderViewModel();

    await act(async () => {
      result.current.onOpenTerms();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.terms.openFailed));
    expect(openURL).toHaveBeenCalledWith(TERMS_URL);
    openURL.mockRestore();
  });

  it('opens a message to report a problem, and gives the address when it could not', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no mail app'));
    const { result } = await renderViewModel();

    await act(async () => {
      result.current.onReport();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.report.openFailed(SUPPORT_EMAIL)));
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining(`mailto:${SUPPORT_EMAIL}`));
    openURL.mockRestore();
  });

  it('replaces the error of a past sign-out with the one of the privacy policy', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const { authService, result } = await renderViewModel();
    authService.signOut.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    await act(async () => {
      result.current.onSignOut();
    });
    await waitFor(() => expect(result.current.error).toBe(FR.account.offline));

    await act(async () => {
      result.current.onOpenPrivacyPolicy();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.privacy.openFailed));
    openURL.mockRestore();
  });

  it('says that the notifications do not reach this phone yet', async () => {
    const { result } = await renderViewModel();

    await waitFor(() =>
      expect(result.current.notificationItem).toEqual({
        text: FR.notifications.statusUnsupported,
        action: null,
      }),
    );
  });

  it('turns the notifications on', async () => {
    const { notificationService, result } = await renderViewModel(NotificationStatus.ASKABLE);
    await waitFor(() =>
      expect(result.current.notificationItem?.text).toBe(FR.notifications.statusOff),
    );
    notificationService.enable.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ENABLED));

    await act(async () => {
      result.current.onEnableNotifications();
    });

    await waitFor(() =>
      expect(result.current.notificationItem?.text).toBe(FR.notifications.statusEnabled),
    );
    expect(result.current).toMatchObject({ isEnablingNotifications: false, error: null });
  });

  it('says why the notifications could not be turned on', async () => {
    const { notificationService, result } = await renderViewModel(NotificationStatus.ASKABLE);
    notificationService.enable.mockReturnValue(
      errAsync({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.OFFLINE,
      }),
    );

    await act(async () => {
      result.current.onEnableNotifications();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.notifications.notRegistered));
  });

  it('opens the settings of a phone that blocks them, and says when it could not', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockRejectedValue(new Error('no'));
    const { result } = await renderViewModel(NotificationStatus.BLOCKED);
    await waitFor(() =>
      expect(result.current.notificationItem?.text).toBe(FR.notifications.statusBlocked),
    );

    await act(async () => {
      result.current.onOpenPhoneSettings();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.notifications.openSettingsFailed));
    expect(openSettings).toHaveBeenCalledTimes(1);
    openSettings.mockRestore();
  });
});
