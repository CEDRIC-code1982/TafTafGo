import { fireEvent, render, screen } from '@testing-library/react-native';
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
});
