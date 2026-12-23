import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';
import { Alert } from 'react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aGroupDetailsForAdmin } from '../../../../utils/groupFixtures';
import { GroupScreen } from '@/features/group/screens/GroupScreen';
import type { TabParamList } from '@/navigation/types';
import { MemberRole } from '@taftafgo/domain/types';

const Tab = createBottomTabNavigator<TabParamList>();

/** The screen in a tab, which gives it its navigation and its route. */
const GroupTab = () => (
  <NavigationContainer>
    <Tab.Navigator>
      <Tab.Screen component={GroupScreen} name="Group" />
    </Tab.Navigator>
  </NavigationContainer>
);

/** The screen of the group Léa administers, once she asked to replace its code. */
const renderAndAskToReplace = async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const { groupService, wrapper } = createAccountStateWrapper();
  const details = aGroupDetailsForAdmin();
  groupService.listMyGroups.mockReturnValue(
    okAsync([{ id: details.id, name: details.name, role: MemberRole.ADMIN, memberCount: 2 }]),
  );
  groupService.getGroupDetails.mockReturnValue(okAsync(details));
  groupService.regenerateInvitation.mockReturnValue(
    okAsync({ code: 'EFGH6789', expiresAt: '2099-02-01T12:00:00Z' }),
  );
  await render(<GroupTab />, { wrapper });
  await fireEvent.press(await screen.findByTestId('group.replace_button'));

  return { buttons: alert.mock.calls[0]?.[2] ?? [], details, groupService };
};

describe('GroupScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('replaces a code that still works only once the admin confirms', async () => {
    const { buttons, details, groupService } = await renderAndAskToReplace();
    expect(groupService.regenerateInvitation).not.toHaveBeenCalled();

    await act(async () => {
      buttons.find((button) => button.style === 'destructive')?.onPress?.();
    });

    await waitFor(() => expect(groupService.regenerateInvitation).toHaveBeenCalledWith(details.id));
  });

  it('keeps the code when the admin changes their mind', async () => {
    const { buttons, groupService } = await renderAndAskToReplace();

    await act(async () => {
      buttons.find((button) => button.style === 'cancel')?.onPress?.();
    });

    expect(buttons).toHaveLength(2);
    expect(groupService.regenerateInvitation).not.toHaveBeenCalled();
  });
});
