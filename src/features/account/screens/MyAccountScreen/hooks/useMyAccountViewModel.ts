import { useState } from 'react';

import { PRIVACY_POLICY_URL, TERMS_URL } from '../../../../../core/webPages';
import { usePhoneSettings, useProblemReport, useWebPage } from '../../../../../hooks';
import { FR } from '../../../../../locales';
import {
  useEnableNotifications,
  useNotificationStatus,
  useSession,
  useSignOut,
} from '../../../../../state';
import { toAccountErrorMessage } from '../../../helper';
import { toNotificationErrorMessage, toNotificationItem } from '../helper';
import type { MyAccountViewModel } from '../types';

/** What can fail in « Mon compte ». */
const AccountAction = {
  SIGN_OUT: 'signOut',
  OPEN_PRIVACY_POLICY: 'openPrivacyPolicy',
  OPEN_TERMS: 'openTerms',
  REPORT_PROBLEM: 'reportProblem',
  ENABLE_NOTIFICATIONS: 'enableNotifications',
  OPEN_PHONE_SETTINGS: 'openPhoneSettings',
} as const;
type AccountAction = (typeof AccountAction)[keyof typeof AccountAction];

/**
 * Prepares « Mon compte »: the address of the account, whether this phone receives the
 * notifications, signing out, reporting a problem, the terms of use and the privacy policy.
 */
export const useMyAccountViewModel = (): MyAccountViewModel => {
  // The screen has one error banner: only the last action tapped speaks in it.
  const [lastAction, setLastAction] = useState<AccountAction | null>(null);
  const session = useSession();
  const signOut = useSignOut();
  const notificationStatus = useNotificationStatus();
  const enableNotifications = useEnableNotifications();
  const privacyPolicy = useWebPage(PRIVACY_POLICY_URL);
  const terms = useWebPage(TERMS_URL);
  const problemReport = useProblemReport();
  const phoneSettings = usePhoneSettings();

  const errors: Record<AccountAction, string | null> = {
    [AccountAction.SIGN_OUT]: toAccountErrorMessage(signOut.error),
    [AccountAction.OPEN_PRIVACY_POLICY]: privacyPolicy.hasFailed ? FR.privacy.openFailed : null,
    [AccountAction.OPEN_TERMS]: terms.hasFailed ? FR.terms.openFailed : null,
    [AccountAction.REPORT_PROBLEM]: problemReport.error,
    [AccountAction.ENABLE_NOTIFICATIONS]: toNotificationErrorMessage(enableNotifications.error),
    [AccountAction.OPEN_PHONE_SETTINGS]: phoneSettings.hasFailed
      ? FR.notifications.openSettingsFailed
      : null,
  };

  const handleSignOut = () => {
    setLastAction(AccountAction.SIGN_OUT);
    signOut.mutate();
  };

  const handleOpenPrivacyPolicy = () => {
    setLastAction(AccountAction.OPEN_PRIVACY_POLICY);
    privacyPolicy.onOpen();
  };

  const handleOpenTerms = () => {
    setLastAction(AccountAction.OPEN_TERMS);
    terms.onOpen();
  };

  const handleReport = () => {
    setLastAction(AccountAction.REPORT_PROBLEM);
    problemReport.onReport();
  };

  const handleEnableNotifications = () => {
    setLastAction(AccountAction.ENABLE_NOTIFICATIONS);
    enableNotifications.mutate();
  };

  const handleOpenPhoneSettings = () => {
    setLastAction(AccountAction.OPEN_PHONE_SETTINGS);
    phoneSettings.onOpen();
  };

  return {
    email: session.data?.email ?? '',
    isSigningOut: signOut.isPending,
    notificationItem: toNotificationItem(notificationStatus.data),
    isEnablingNotifications: enableNotifications.isPending,
    error: lastAction === null ? null : errors[lastAction],
    onSignOut: handleSignOut,
    onOpenPrivacyPolicy: handleOpenPrivacyPolicy,
    onOpenTerms: handleOpenTerms,
    onReport: handleReport,
    onEnableNotifications: handleEnableNotifications,
    onOpenPhoneSettings: handleOpenPhoneSettings,
  };
};
