import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';
import { Text } from 'react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { EnableNotificationsScreen } from '@/features/notification/screens/EnableNotificationsScreen';
import { FR } from '@/locales';
import type { RootStackParamList } from '@/navigation/types';
import { NotificationAudience } from '@/types/notificationAudience';
import { DomainErrorCode, NotificationStatus } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const TabsStub = () => <Text testID="tabs.screen">Tabs</Text>;

/** The invitation, open over the tabs. */
const renderInvitation = async () => {
  const state = createAccountStateWrapper();
  await render(
    <NavigationContainer
      initialState={{
        index: 1,
        routes: [
          { name: 'Tabs' },
          { name: 'EnableNotifications', params: { audience: NotificationAudience.DRIVER } },
        ],
      }}
    >
      <Stack.Navigator>
        <Stack.Screen component={TabsStub} name="Tabs" />
        <Stack.Screen component={EnableNotificationsScreen} name="EnableNotifications" />
      </Stack.Navigator>
    </NavigationContainer>,
    { wrapper: state.wrapper },
  );
  await screen.findByTestId('enable_notifications.screen');

  return state;
};

describe('EnableNotificationsScreen', () => {
  it('closes once the user has answered the phone', async () => {
    const { notificationService } = await renderInvitation();
    notificationService.enable.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    expect(screen.getByTestId('enable_notifications.text')).toHaveTextContent(
      FR.notifications.inviteDriver,
    );

    await fireEvent.press(screen.getByTestId('enable_notifications.enable_button'));

    await waitFor(() => expect(screen.queryByTestId('enable_notifications.screen')).toBeNull());
    expect(notificationService.enable).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('tabs.screen')).toBeTruthy();
  });

  it('closes from « Plus tard », without asking the phone anything', async () => {
    const { notificationService } = await renderInvitation();

    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));

    await waitFor(() => expect(screen.queryByTestId('enable_notifications.screen')).toBeNull());
    expect(notificationService.enable).not.toHaveBeenCalled();
  });

  it('stays open and says why when it failed', async () => {
    const { notificationService } = await renderInvitation();
    notificationService.enable.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    await fireEvent.press(screen.getByTestId('enable_notifications.enable_button'));

    expect(await screen.findByTestId('enable_notifications.error_banner')).toBeTruthy();
    expect(screen.getByTestId('enable_notifications.screen')).toBeTruthy();
  });
});
