import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync, ResultAsync } from 'neverthrow';

import { createAccountStateWrapper, createAuthStateWrapper } from '../utils/fakeServices';
import { aGroupDetails } from '../utils/groupFixtures';
import { RootNavigation } from '@/navigation';
import { DomainErrorCode, MemberRole, toGroupId } from '@taftafgo/domain/types';

const MY_GROUPS = [
  {
    id: toGroupId('group-1')._unsafeUnwrap(),
    name: 'Les Lève-tôt',
    role: MemberRole.MEMBER,
    memberCount: 3,
  },
];
const OTHER_GROUP = {
  id: toGroupId('group-2')._unsafeUnwrap(),
  name: 'Les Couche-tard',
  role: MemberRole.MEMBER,
  memberCount: 3,
};
const OTHER_CODE = 'ABCD2345';

/** Opens the modal to join another group, from the Groupe tab of a member of the first one. */
const openOtherGroup = async () => {
  const accountWrapper = createAccountStateWrapper();
  const { groupService, wrapper } = accountWrapper;
  groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
  groupService.getGroupDetails.mockImplementation((groupId) => {
    const details = groupId === OTHER_GROUP.id ? OTHER_GROUP : MY_GROUPS[0];

    return okAsync(aGroupDetails({ id: details?.id, name: details?.name }));
  });
  await render(<RootNavigation />, { wrapper });
  await fireEvent.press(await screen.findByTestId('tabs.group_tab'));
  await fireEvent.press(await screen.findByTestId('group.other_group_button'));
  await screen.findByTestId('join_group.screen');

  return accountWrapper;
};

describe('RootNavigation', () => {
  it('shows the sign-in when nobody is signed in', async () => {
    const { wrapper } = createAuthStateWrapper();

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('sign_in.screen')).toBeTruthy();
    expect(screen.queryByTestId('today.screen')).toBeNull();
  });

  it('shows the sign-in when the session cannot be read', async () => {
    const { authService, wrapper } = createAuthStateWrapper();
    authService.getSession.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('sign_in.screen')).toBeTruthy();
  });

  it('tells when its first screen is mounted, for the splash to open on it', async () => {
    const onReady = jest.fn();
    const { wrapper } = createAuthStateWrapper();

    await render(<RootNavigation onReady={onReady} />, { wrapper });
    await screen.findByTestId('sign_in.screen');

    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('is not ready while the session is unknown', async () => {
    const onReady = jest.fn();
    const { authService, wrapper } = createAuthStateWrapper();
    // A session that is never read.
    authService.getSession.mockReturnValue(new ResultAsync(new Promise(() => undefined)));

    await render(<RootNavigation onReady={onReady} />, { wrapper });

    expect(onReady).not.toHaveBeenCalled();
    expect(screen.queryByTestId('sign_in.screen')).toBeNull();
  });

  it('waits for the account of a signed-in user', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    // A profile request that never answers.
    profileService.getMyProfile.mockReturnValue(new ResultAsync(new Promise(() => undefined)));

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('account_setup.screen')).toBeTruthy();
    expect(screen.queryByTestId('sign_in.screen')).toBeNull();
  });

  it('asks a new user for a first name', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(okAsync(null));

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('first_name.screen')).toBeTruthy();
  });

  it('asks a user without a group to join or create one', async () => {
    const { wrapper } = createAccountStateWrapper();

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('join_group.screen')).toBeTruthy();
  });

  it('shows the app to a member of a group, on the trips of the day', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));

    await render(<RootNavigation />, { wrapper });

    expect(await screen.findByTestId('today.screen')).toBeTruthy();
    expect(screen.queryByTestId('join_group.screen')).toBeNull();
    expect(screen.queryByTestId('group.screen')).toBeNull();
  });

  it('goes from the trips of the day to the group, and back', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    groupService.getGroupDetails.mockReturnValue(okAsync(aGroupDetails()));
    await render(<RootNavigation />, { wrapper });

    await fireEvent.press(await screen.findByTestId('tabs.group_tab'));

    expect(await screen.findByTestId('group.screen')).toBeTruthy();
    expect(screen.queryByTestId('today.screen')).toBeNull();

    await fireEvent.press(screen.getByTestId('tabs.today_tab'));

    expect(await screen.findByTestId('today.screen')).toBeTruthy();
  });

  it('shows another group once it is joined', async () => {
    const { groupService } = await openOtherGroup();
    groupService.previewGroup.mockReturnValue(
      okAsync({ name: OTHER_GROUP.name, memberCount: 3, firstNames: ['Marc'] }),
    );
    groupService.joinGroup.mockReturnValue(okAsync(OTHER_GROUP.id));

    await fireEvent.changeText(screen.getByTestId('join_group.code_input'), OTHER_CODE);
    await screen.findByTestId('join_group.preview');
    groupService.listMyGroups.mockReturnValue(okAsync([...MY_GROUPS, OTHER_GROUP]));
    await fireEvent.press(screen.getByTestId('join_group.join_button'));

    await waitFor(() => expect(screen.queryByTestId('join_group.screen')).toBeNull());
    expect(screen.getByTestId('group.title')).toHaveTextContent(OTHER_GROUP.name);
  });

  it('gives the code of another group once it is created, then shows the group', async () => {
    const { groupService } = await openOtherGroup();
    groupService.createGroup.mockReturnValue(
      okAsync({
        groupId: OTHER_GROUP.id,
        invitation: { code: OTHER_CODE, expiresAt: '2026-12-30T08:00:00Z' },
      }),
    );

    await fireEvent.press(screen.getByTestId('join_group.create_button'));
    await fireEvent.changeText(
      await screen.findByTestId('create_group.name_input'),
      OTHER_GROUP.name,
    );
    groupService.listMyGroups.mockReturnValue(okAsync([...MY_GROUPS, OTHER_GROUP]));
    await fireEvent.press(screen.getByTestId('create_group.submit_button'));

    expect(await screen.findByTestId('group_created.code')).toHaveTextContent('ABCD-2345');
    // The code is the end of the modal: neither the form nor the code to type is behind it.
    expect(screen.queryByTestId('create_group.screen')).toBeNull();
    expect(screen.queryByTestId('join_group.screen')).toBeNull();

    await fireEvent.press(screen.getByTestId('group_created.continue_button'));

    await waitFor(() => expect(screen.queryByTestId('group_created.screen')).toBeNull());
    expect(screen.getByTestId('group.title')).toHaveTextContent(OTHER_GROUP.name);
    expect(screen.queryByTestId('today.screen')).toBeNull();
  });

  it('comes back to the group when the modal is closed', async () => {
    await openOtherGroup();

    await fireEvent.press(screen.getByTestId('join_group.close_button'));

    await waitFor(() => expect(screen.queryByTestId('join_group.screen')).toBeNull());
    expect(screen.getByTestId('group.title')).toHaveTextContent('Les Lève-tôt');
  });

  it('closes the modal from the creation, or goes back to the code', async () => {
    await openOtherGroup();

    await fireEvent.press(screen.getByTestId('join_group.create_button'));
    await fireEvent.press(await screen.findByTestId('create_group.back_button'));
    await waitFor(() => expect(screen.queryByTestId('create_group.screen')).toBeNull());
    expect(screen.getByTestId('join_group.screen')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('join_group.create_button'));
    await fireEvent.press(await screen.findByTestId('create_group.close_button'));

    await waitFor(() => expect(screen.queryByTestId('create_group.screen')).toBeNull());
    expect(screen.getByTestId('group.title')).toHaveTextContent('Les Lève-tôt');
  });
});
