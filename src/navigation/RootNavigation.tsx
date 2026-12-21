import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { LINKING } from './linking';
import type { RootStackParamList } from './types';
import { useTheme } from '../core/theme';
import { SignInCallbackScreen } from '../features/auth/screens/SignInCallbackScreen';
import { SignInScreen } from '../features/auth/screens/SignInScreen';
import { HomeScreen } from '../features/home/screens/HomeScreen';
import { useSession } from '../state';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Root of the navigation. The screens depend on the session: signed out, only sign-in and the
 * screen its link opens exist; signed in, only the app's screens. Signing in or out swaps them
 * without any navigation call. Nothing shows until the session is known, so that a link that
 * opened the app reaches the right screen.
 */
export const RootNavigation = () => {
  const theme = useTheme();
  const session = useSession();

  if (session.data === undefined && !session.isError) {
    return null;
  }
  const isSignedIn = session.data !== undefined && session.data !== null;

  const renderScreens = () => {
    if (isSignedIn) {
      return <Stack.Screen component={HomeScreen} name="Home" />;
    }

    return (
      <>
        <Stack.Screen component={SignInScreen} name="SignIn" />
        <Stack.Screen component={SignInCallbackScreen} name="SignInCallback" />
      </>
    );
  };

  return (
    <NavigationContainer linking={LINKING}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.color.surfaceApp },
        }}
      >
        {renderScreens()}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
