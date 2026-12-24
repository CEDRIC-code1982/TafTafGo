import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { AccountNavigation } from './AccountNavigation';
import { LINKING } from './linking';
import { OtherGroupNavigation } from './OtherGroupNavigation';
import { getScreenOptions } from './screenOptions';
import { TabNavigation } from './TabNavigation';
import type { RootStackParamList } from './types';
import { useTheme } from '../core/theme';
import { SignInCallbackScreen } from '../features/auth/screens/SignInCallbackScreen';
import { SignInScreen } from '../features/auth/screens/SignInScreen';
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
import { AccountSetupStep, useAccountSetup, useSession } from '../state';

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

/**
 * Signed in: the screens of the step the account is at. A first name first, then a group to
 * join or create, then the app. Each step reached swaps the screens without any navigation call.
 *
 * « Mon compte » exists at several steps, hence its navigation key: without it, the open modal
 * would survive the change of step as the only route left, with nothing under it to go back to.
 */
const SignedInNavigator = () => {
  const theme = useTheme();
  const setup = useAccountSetup();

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

  if (session.data === undefined && !session.isError) {
    return null;
  }
  const isSignedIn = session.data !== undefined && session.data !== null;
  const navigator = isSignedIn ? <SignedInNavigator /> : <SignedOutNavigator />;

  return (
    <NavigationContainer linking={LINKING} onReady={props.onReady}>
      {navigator}
    </NavigationContainer>
  );
};
