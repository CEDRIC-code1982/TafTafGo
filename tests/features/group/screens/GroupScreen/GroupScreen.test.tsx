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

/** The screen of the group Léa administers, once she pressed these buttons up to an alert. */
const renderAndPress = async (testIds: string[]) => {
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
  groupService.leaveGroup.mockReturnValue(okAsync(undefined));
  groupService.removeMember.mockReturnValue(okAsync(undefined));
  await render(<GroupTab />, { wrapper });
  for (const testId of testIds) {
    await fireEvent.press(await screen.findByTestId(testId));
  }

  return { buttons: alert.mock.calls[0]?.[2] ?? [], details, groupService };
};

const renderAndAskToReplace = () => renderAndPress(['group.replace_button']);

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

  it('leaves the group to the chosen successor once the admin confirms', async () => {
    const { buttons, details, groupService } = await renderAndPress([
      'group.leave_button',
      'group.successor_paul_item',
    ]);
    expect(groupService.leaveGroup).not.toHaveBeenCalled();

    await act(async () => {
      buttons.find((button) => button.style === 'destructive')?.onPress?.();
    });

    await waitFor(() => expect(groupService.leaveGroup).toHaveBeenCalledWith(details.id, 'paul'));
  });

  it('removes a member only once the admin confirms', async () => {
    const { buttons, groupService } = await renderAndPress(['group.remove_paul_button']);
    expect(groupService.removeMember).not.toHaveBeenCalled();

    await act(async () => {
      buttons.find((button) => button.style === 'destructive')?.onPress?.();
    });

    await waitFor(() => expect(groupService.removeMember).toHaveBeenCalledWith('paul'));
  });
});
