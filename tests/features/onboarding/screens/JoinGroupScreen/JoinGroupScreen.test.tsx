import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { CreateGroupScreen } from '@/features/onboarding/screens/CreateGroupScreen';
import { JoinGroupScreen } from '@/features/onboarding/screens/JoinGroupScreen';
import { AccountNavigation } from '@/navigation/AccountNavigation';
import type { RootStackParamList } from '@/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderJoinGroup = async () => {
  const { wrapper } = createAccountStateWrapper();
  await render(
    <NavigationContainer>
      <Stack.Navigator initialRouteName="JoinGroup" screenOptions={{ headerShown: false }}>
        <Stack.Screen component={JoinGroupScreen} name="JoinGroup" />
        <Stack.Screen component={CreateGroupScreen} name="CreateGroup" />
        <Stack.Screen component={AccountNavigation} name="Account" />
      </Stack.Navigator>
    </NavigationContainer>,
    { wrapper },
  );
};

describe('JoinGroupScreen', () => {
  it('leads to the creation of a group, and back', async () => {
    await renderJoinGroup();

    await fireEvent.press(await screen.findByTestId('join_group.create_button'));
    expect(await screen.findByTestId('create_group.screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('create_group.back_button'));

    await waitFor(() => expect(screen.queryByTestId('create_group.screen')).toBeNull());
    expect(screen.getByTestId('join_group.screen')).toBeTruthy();
  });

  it('opens the account', async () => {
    await renderJoinGroup();

    await fireEvent.press(await screen.findByTestId('join_group.my_account_button'));

    expect(await screen.findByTestId('my_account.screen')).toBeTruthy();
  });
});
