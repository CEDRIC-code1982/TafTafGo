import { focusManager } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { errAsync, ok, okAsync, ResultAsync } from 'neverthrow';
import { Alert } from 'react-native';

import {
  aLocalDate,
  createAccountStateWrapper,
  createAuthStateWrapper,
} from '../utils/fakeServices';
import { aGroupDetails } from '../utils/groupFixtures';
import { aClosedMonth, anOpenMonth, aPastMonth, aTransfer } from '../utils/settlementFixtures';
import { aMoney } from '../utils/tripFixtures';
import { FR } from '@/locales';
import { RootNavigation } from '@/navigation';
import {
  DayStatus,
  DomainErrorCode,
  MemberRole,
  toGroupId,
  toTripId,
} from '@taftafgo/domain/types';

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

/** Opens the Semaine tab of someone who plans to drive on Friday, without a trip yet. */
const openWeek = async () => {
  const accountWrapper = createAccountStateWrapper();
  const { groupService, weekService, wrapper } = accountWrapper;
  groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
  weekService.listDayPlans.mockReturnValue(
    okAsync([{ date: aLocalDate('2026-12-18'), status: DayStatus.DRIVER, isException: false }]),
  );
  await render(<RootNavigation />, { wrapper });
  await fireEvent.press(await screen.findByTestId('tabs.week_tab'));
  await screen.findByTestId('week.screen');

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

  it('opens the account from the group, then comes back', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    groupService.getGroupDetails.mockReturnValue(okAsync(aGroupDetails()));
    await render(<RootNavigation />, { wrapper });
    await fireEvent.press(await screen.findByTestId('tabs.group_tab'));

    await fireEvent.press(await screen.findByTestId('group.my_account_button'));
    await fireEvent.press(await screen.findByTestId('my_account.close_button'));

    await waitFor(() => expect(screen.queryByTestId('my_account.screen')).toBeNull());
    expect(screen.getByTestId('group.screen')).toBeTruthy();
  });

  it('opens the account of a user without a first name', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(okAsync(null));
    await render(<RootNavigation />, { wrapper });

    await fireEvent.press(await screen.findByTestId('first_name.my_account_button'));

    expect(await screen.findByTestId('my_account.screen')).toBeTruthy();
  });

  it('opens the account of a user without a group', async () => {
    const { wrapper } = createAccountStateWrapper();
    await render(<RootNavigation />, { wrapper });

    await fireEvent.press(await screen.findByTestId('join_group.my_account_button'));

    expect(await screen.findByTestId('my_account.screen')).toBeTruthy();
  });

  it('closes the account when the setup moves on under it', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(okAsync(null));
    await render(<RootNavigation />, { wrapper });
    await fireEvent.press(await screen.findByTestId('first_name.my_account_button'));
    await screen.findByTestId('my_account.screen');
    profileService.getMyProfile.mockReturnValue(okAsync({ firstName: 'Léa' }));

    // Coming back to the app reads the profile again: the first name was given on another phone.
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    expect(await screen.findByTestId('join_group.screen')).toBeTruthy();
    expect(screen.queryByTestId('my_account.screen')).toBeNull();
  });

  it('shows the balances from their tab', async () => {
    const { groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    await render(<RootNavigation />, { wrapper });

    await fireEvent.press(await screen.findByTestId('tabs.balances_tab'));

    expect(await screen.findByTestId('balances.screen')).toBeTruthy();
    expect(screen.queryByTestId('today.screen')).toBeNull();
  });

  it('counts the payments to handle on the tab of the balances', async () => {
    const { groupService, settlementService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([aClosedMonth({ transfers: [aTransfer('transfer-1')] })]),
    );
    await render(<RootNavigation />, { wrapper });

    await waitFor(() => {
      expect(screen.getByTestId('tabs.balances_tab').props.accessibilityLabel).toBe(
        FR.tabs.balancesToHandle(1),
      );
    });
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

  it('opens the typical week from the Semaine tab, then comes back to it', async () => {
    await openWeek();

    await fireEvent.press(screen.getByTestId('week.typical_week_button'));
    expect(await screen.findByTestId('typical_week.screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('typical_week.close_button'));

    await waitFor(() => expect(screen.queryByTestId('typical_week.screen')).toBeNull());
    expect(screen.getByTestId('week.screen')).toBeTruthy();
  });

  it('opens a day of the week, then comes back to it', async () => {
    await openWeek();

    await fireEvent.press(await screen.findByTestId('week.day_2026-12-18'));
    expect(await screen.findByTestId('day.screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day.close_button'));

    await waitFor(() => expect(screen.queryByTestId('day.screen')).toBeNull());
    expect(screen.getByTestId('week.screen')).toBeTruthy();
  });

  it('proposes a trip from the week, then comes back to it', async () => {
    await openWeek();

    await fireEvent.press(await screen.findByTestId('week.day_2026-12-18.propose_button'));
    expect(await screen.findByTestId('propose_trip.screen')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('propose_trip.close_button'));

    await waitFor(() => expect(screen.queryByTestId('propose_trip.screen')).toBeNull());
    expect(screen.getByTestId('week.screen')).toBeTruthy();
  });

  it('comes back to the week once a trip is proposed from a day', async () => {
    const { tripService } = await openWeek();
    tripService.proposeTrip.mockReturnValue(okAsync(toTripId('trip-9')._unsafeUnwrap()));
    tripService.previewFullCar.mockReturnValue(
      ok({
        participantCount: 4,
        passengerShareCents: aMoney(200),
        driverShareCents: aMoney(200),
        isEven: true,
      }),
    );

    await fireEvent.press(await screen.findByTestId('week.day_2026-12-18'));
    await fireEvent.press(await screen.findByTestId('day.propose_button'));
    await fireEvent.changeText(await screen.findByTestId('propose_trip.price_input'), '8');
    await fireEvent.press(screen.getByTestId('propose_trip.submit_button'));

    await waitFor(() => expect(screen.queryByTestId('propose_trip.screen')).toBeNull());
    // The day is closed too: what was planned there is done.
    expect(screen.queryByTestId('day.screen')).toBeNull();
    expect(screen.getByTestId('week.screen')).toBeTruthy();
    expect(tripService.proposeTrip).toHaveBeenCalledWith(
      expect.objectContaining({ date: '2026-12-18' }),
    );
  });

  it('opens the trips behind the balance of a month, then comes back to it', async () => {
    const { groupService, settlementService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));
    await render(<RootNavigation />, { wrapper });
    await fireEvent.press(await screen.findByTestId('tabs.balances_tab'));

    await fireEvent.press(await screen.findByTestId('balances.month_2026-12.trips_button'));

    expect(await screen.findByTestId('month_trips.trip_trip-1')).toBeTruthy();
    expect(settlementService.getMonthTrips).toHaveBeenCalledWith(
      anOpenMonth().groupId,
      anOpenMonth().month,
    );

    await fireEvent.press(screen.getByTestId('month_trips.close_button'));

    await waitFor(() => expect(screen.queryByTestId('month_trips.screen')).toBeNull());
    expect(screen.getByTestId('balances.screen')).toBeTruthy();
  });

  it('opens the past months, then the trips of one of them, and comes back step by step', async () => {
    const { groupService, settlementService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));
    settlementService.listPastMonths.mockReturnValue(okAsync([aPastMonth()]));
    await render(<RootNavigation />, { wrapper });
    await fireEvent.press(await screen.findByTestId('tabs.balances_tab'));

    await fireEvent.press(await screen.findByTestId('balances.past_months_button'));
    await fireEvent.press(await screen.findByTestId('past_months.month_2026-11_item'));
    await fireEvent.press(screen.getByTestId('past_months.month_2026-11.trips_button'));

    expect(await screen.findByTestId('month_trips.trip_trip-1')).toBeTruthy();
    expect(settlementService.getMonthTrips).toHaveBeenCalledWith(
      anOpenMonth().groupId,
      aPastMonth().month,
    );

    await fireEvent.press(screen.getByTestId('month_trips.close_button'));
    await waitFor(() => expect(screen.queryByTestId('month_trips.screen')).toBeNull());
    // The month is still unfolded: the user goes on where they were.
    expect(screen.getByTestId('past_months.month_2026-11.details')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('past_months.close_button'));
    await waitFor(() => expect(screen.queryByTestId('past_months.screen')).toBeNull());
    expect(screen.getByTestId('balances.screen')).toBeTruthy();
  });

  it('opens the statement of a closed month from its trips, then comes back to them', async () => {
    const { groupService, settlementService, statementService, wrapper } =
      createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));
    settlementService.listPastMonths.mockReturnValue(okAsync([aPastMonth()]));
    statementService.canCreateStatement.mockReturnValue(okAsync(true));
    await render(<RootNavigation />, { wrapper });
    await fireEvent.press(await screen.findByTestId('tabs.balances_tab'));
    await fireEvent.press(await screen.findByTestId('balances.past_months_button'));
    await fireEvent.press(await screen.findByTestId('past_months.month_2026-11_item'));
    await fireEvent.press(screen.getByTestId('past_months.month_2026-11.trips_button'));

    await fireEvent.press(await screen.findByTestId('month_trips.create_statement_button'));
    await fireEvent.changeText(await screen.findByTestId('statement.employee_input'), 'Alix');
    await fireEvent.changeText(screen.getByTestId('statement.employer_input'), 'Atelier');
    await fireEvent.press(screen.getByTestId('statement.submit_button'));

    await waitFor(() =>
      expect(statementService.createStatement).toHaveBeenCalledWith(
        expect.objectContaining({ groupId: anOpenMonth().groupId, month: aPastMonth().month }),
      ),
    );
    // The share sheet is closed: the form is still there.
    expect(screen.getByTestId('statement.screen')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('statement.close_button'));
    await waitFor(() => expect(screen.queryByTestId('statement.screen')).toBeNull());
    expect(screen.getByTestId('month_trips.screen')).toBeTruthy();
  });

  it('comes back to the sign-in once the account is deleted, and says so', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { accountService, groupService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
    await render(<RootNavigation />, { wrapper });
    await fireEvent.press(await screen.findByTestId('tabs.group_tab'));
    await fireEvent.press(await screen.findByTestId('group.my_account_button'));
    await fireEvent.press(await screen.findByTestId('my_account.delete_button'));
    await fireEvent.press(await screen.findByTestId('delete_account.delete_button'));
    expect(accountService.deleteMyAccount).not.toHaveBeenCalled();

    const confirmation = alert.mock.calls[0]?.[2]?.find((button) => button.style === 'destructive');
    await act(async () => {
      confirmation?.onPress?.();
    });

    expect(await screen.findByTestId('sign_in.screen')).toBeTruthy();
    expect(screen.queryByTestId('delete_account.screen')).toBeNull();
    expect(accountService.deleteMyAccount).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenLastCalledWith(
      FR.deleteAccount.doneTitle,
      undefined,
      expect.anything(),
    );
    alert.mockRestore();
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
