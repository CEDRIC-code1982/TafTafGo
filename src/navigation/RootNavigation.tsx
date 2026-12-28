import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect } from 'react';

import { AccountNavigation } from './AccountNavigation';
import { useNotificationOpening } from './hooks/useNotificationOpening';
import { LINKING } from './linking';
import { OtherGroupNavigation } from './OtherGroupNavigation';
import { getScreenOptions } from './screenOptions';
import { TabNavigation } from './TabNavigation';
import type { RootStackParamList } from './types';
import { useTheme } from '../core/theme';
import { SignInCallbackScreen } from '../features/auth/screens/SignInCallbackScreen';
import { SignInScreen } from '../features/auth/screens/SignInScreen';
import { EnableNotificationsScreen } from '../features/notification/screens/EnableNotificationsScreen';
import { AccountSetupScreen } from '../features/onboarding/screens/AccountSetupScreen';
import { CreateGroupScreen } from '../features/onboarding/screens/CreateGroupScreen';
import { FirstNameScreen } from '../features/onboarding/screens/FirstNameScreen';
import { GroupCreatedScreen } from '../features/onboarding/screens/GroupCreatedScreen';
import { JoinGroupScreen } from '../features/onboarding/screens/JoinGroupScreen';
import { MonthTripsScreen } from '../features/settlement/screens/MonthTripsScreen';
import { ProposeTripScreen } from '../features/today/screens/ProposeTripScreen';
import { ValidateTripScreen } from '../features/today/screens/ValidateTripScreen';
import { DayScreen } from '../features/week/screens/DayScreen';
import { TypicalWeekScreen } from '../features/week/screens/TypicalWeekScreen';
import {
  AccountSetupStep,
  useAccountSetup,
  useNotificationRegistration,
  useSession,
  useTappedNotification,
} from '../state';
import type { NotificationTarget } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Signed out: sign-in, and the screen its link opens. */
const SignedOutNavigator = () => {
  const theme = useTheme();

  return (
    <Stack.Navigator screenOptions={getScreenOptions(theme)}>
      <Stack.Screen component={SignInScreen} name="SignIn" />
      <Stack.Screen component={SignInCallbackScreen} name="SignInCallback" />
    </Stack.Navigator>
  );
};

interface SignedInNavigatorProps {
  /** Where the notification just tapped leads, null when there is none. */
  notificationTarget: NotificationTarget | null;
  onNotificationHandled: () => void;
}

/**
 * Signed in: the screens of the step the account is at. A first name first, then a group to
 * join or create, then the app. Each step reached swaps the screens without any navigation call.
 *
 * « Mon compte » exists at several steps, hence its navigation key: without it, the open modal
 * would survive the change of step as the only route left, with nothing under it to go back to.
 *
 * It also opens the screen of the notification just tapped, once the app is there to show it.
 */
const SignedInNavigator = (props: SignedInNavigatorProps) => {
  const theme = useTheme();
  const setup = useAccountSetup();
  useNotificationOpening({
    target: props.notificationTarget,
    isReady: setup.step === AccountSetupStep.READY,
    onHandled: props.onNotificationHandled,
  });

  const renderScreens = () => {
    if (setup.step === AccountSetupStep.FIRST_NAME) {
      return (
        <>
          <Stack.Screen component={FirstNameScreen} name="FirstName" />
          <Stack.Screen
            component={AccountNavigation}
            name="Account"
            navigationKey={setup.step}
            options={{ presentation: 'modal' }}
          />
        </>
      );
    }
    if (setup.step === AccountSetupStep.GROUP) {
      return (
        <>
          <Stack.Screen component={JoinGroupScreen} name="JoinGroup" />
          <Stack.Screen component={CreateGroupScreen} name="CreateGroup" />
          <Stack.Screen
            component={AccountNavigation}
            name="Account"
            navigationKey={setup.step}
            options={{ presentation: 'modal' }}
          />
        </>
      );
    }
    if (setup.step === AccountSetupStep.GROUP_CREATED) {
      return <Stack.Screen component={GroupCreatedScreen} name="GroupCreated" />;
    }
    if (setup.step === AccountSetupStep.READY) {
      return (
        <>
          <Stack.Screen component={TabNavigation} name="Tabs" />
          <Stack.Screen component={DayScreen} name="Day" options={{ presentation: 'modal' }} />
          <Stack.Screen
            component={TypicalWeekScreen}
            name="TypicalWeek"
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            component={MonthTripsScreen}
            name="MonthTrips"
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            component={ProposeTripScreen}
            name="ProposeTrip"
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            component={ValidateTripScreen}
            name="ValidateTrip"
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            component={EnableNotificationsScreen}
            name="EnableNotifications"
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            component={OtherGroupNavigation}
            name="OtherGroup"
            options={{ presentation: 'modal' }}
          />
          <Stack.Screen
            component={AccountNavigation}
            name="Account"
            navigationKey={setup.step}
            options={{ presentation: 'modal' }}
          />
        </>
      );
    }

    return <Stack.Screen component={AccountSetupScreen} name="AccountSetup" />;
  };

  return (
    <Stack.Navigator screenOptions={getScreenOptions(theme)}>{renderScreens()}</Stack.Navigator>
  );
};

interface RootNavigationProps {
  /** The session is known and the first screen is mounted: the splash can open on it. */
  onReady?: () => void;
}

/**
 * Root of the navigation. The screens depend on the session: signed out, only sign-in and the
 * screen its link opens exist; signed in, only the app's screens, whose account queries never
 * run while signed out. Signing in or out swaps them without any navigation call. Nothing shows
 * until the session is known, so that a link that opened the app reaches the right screen.
 */
export const RootNavigation = (props: RootNavigationProps) => {
  const session = useSession();
  const isSignedOut = session.data === null;
  const { target, onHandled } = useTappedNotification();
  useNotificationRegistration();

  useEffect(() => {
    // Whoever signs in next may be someone else: the notification of the former account is
    // dropped rather than kept for them.
    if (isSignedOut && target !== null) {
      onHandled();
    }
  }, [isSignedOut, onHandled, target]);

  if (session.data === undefined && !session.isError) {
    return null;
  }
  const isSignedIn = session.data !== undefined && session.data !== null;
  const navigator = isSignedIn ? (
    <SignedInNavigator notificationTarget={target} onNotificationHandled={onHandled} />
  ) : (
    <SignedOutNavigator />
  );

  return (
    <NavigationContainer linking={LINKING} onReady={props.onReady}>
      {navigator}
    </NavigationContainer>
  );
};
