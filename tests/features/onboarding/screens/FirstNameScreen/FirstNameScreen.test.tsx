import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { FirstNameScreen } from '@/features/onboarding/screens/FirstNameScreen';
import { AccountNavigation } from '@/navigation/AccountNavigation';
import type { RootStackParamList } from '@/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderFirstName = async () => {
  const state = createAccountStateWrapper();
  await render(
    <NavigationContainer>
      <Stack.Navigator initialRouteName="FirstName" screenOptions={{ headerShown: false }}>
        <Stack.Screen component={FirstNameScreen} name="FirstName" />
        <Stack.Screen component={AccountNavigation} name="Account" />
      </Stack.Navigator>
    </NavigationContainer>,
    { wrapper: state.wrapper },
  );

  return state;
};

describe('FirstNameScreen', () => {
  it('saves the typed first name', async () => {
    const { profileService } = await renderFirstName();
    profileService.setFirstName.mockReturnValue(okAsync({ firstName: 'Léa' }));

    await fireEvent.changeText(await screen.findByTestId('first_name.first_name_input'), 'Léa');
    await fireEvent.press(screen.getByTestId('first_name.submit_button'));

    await waitFor(() => expect(profileService.setFirstName).toHaveBeenCalledWith('Léa'));
  });

  it('opens the account', async () => {
    await renderFirstName();

    await fireEvent.press(await screen.findByTestId('first_name.my_account_button'));

    expect(await screen.findByTestId('my_account.screen')).toBeTruthy();
  });
});
