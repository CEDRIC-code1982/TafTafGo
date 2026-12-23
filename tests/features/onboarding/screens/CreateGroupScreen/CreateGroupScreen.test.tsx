import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { CreateGroupScreen } from '@/features/onboarding/screens/CreateGroupScreen';
import type { RootStackParamList } from '@/navigation/types';
import { toGroupId } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

describe('CreateGroupScreen', () => {
  it('creates the group with the typed name', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.createGroup.mockReturnValue(
      okAsync({
        groupId: toGroupId('group-1')._unsafeUnwrap(),
        invitation: { code: 'ABCD2345', expiresAt: '2026-12-30T08:00:00Z' },
      }),
    );

    await render(
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen component={CreateGroupScreen} name="CreateGroup" />
        </Stack.Navigator>
      </NavigationContainer>,
      { wrapper },
    );
    await fireEvent.changeText(
      await screen.findByTestId('create_group.name_input'),
      'Les Lève-tôt',
    );
    await fireEvent.press(screen.getByTestId('create_group.submit_button'));

    await waitFor(() => expect(groupService.createGroup).toHaveBeenCalledWith('Les Lève-tôt'));
  });
});
