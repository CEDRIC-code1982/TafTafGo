import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { errAsync } from 'neverthrow';

import { createAuthStateWrapper } from '../../../../utils/fakeServices';
import { SignInCallbackScreen } from '@/features/auth/screens/SignInCallbackScreen';
import { SignInScreen } from '@/features/auth/screens/SignInScreen';
import type { RootStackParamList } from '@/navigation/types';
import { AuthErrorCode } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

describe('SignInCallbackScreen', () => {
  it('signs in with the code of the link, and leads back to the sign-in when it failed', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.completeSignIn.mockReturnValue(errAsync({ code: AuthErrorCode.INVALID_LINK }));

    await render(
      <NavigationContainer>
        <Stack.Navigator initialRouteName="SignInCallback" screenOptions={{ headerShown: false }}>
          <Stack.Screen component={SignInScreen} name="SignIn" />
          <Stack.Screen
            component={SignInCallbackScreen}
            initialParams={{ code: 'code-1' }}
            name="SignInCallback"
          />
        </Stack.Navigator>
      </NavigationContainer>,
      { wrapper },
    );
    await fireEvent.press(await screen.findByTestId('sign_in_callback.back_to_sign_in_button'));

    expect(authService.completeSignIn).toHaveBeenCalledWith('code-1');
    expect(await screen.findByTestId('sign_in.screen')).toBeTruthy();
  });
});
