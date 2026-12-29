import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ok, okAsync, ResultAsync } from 'neverthrow';

import { BEFORE_DEPARTURE, setDeviceTime } from '../../utils/deviceTime';
import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { aClosedMonth, anOpenMonth, aTransfer } from '../../utils/settlementFixtures';
import { aTripOverview } from '../../utils/tripFixtures';
import { RootNavigation } from '@/navigation';
import {
  MemberRole,
  NotificationScreen,
  toGroupId,
  type NotificationTarget,
  type Profile,
} from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const OTHER_GROUP_ID = toGroupId('group-2')._unsafeUnwrap();
const MY_GROUPS = [
  { id: GROUP_ID, name: 'Les Lève-tôt', role: MemberRole.MEMBER, memberCount: 3 },
  { id: OTHER_GROUP_ID, name: 'Les Couche-tard', role: MemberRole.MEMBER, memberCount: 3 },
];
const FRIDAY: NotificationTarget = {
  screen: NotificationScreen.DAY,
  groupId: GROUP_ID,
  date: aLocalDate('2026-12-18'),
};
const HIDDEN_TOO = { includeHiddenElements: true };

/** The app of a member of two groups. */
const createApp = () => {
  const state = createAccountStateWrapper();
  state.groupService.listMyGroups.mockReturnValue(okAsync(MY_GROUPS));
  state.tripService.listTrips.mockReturnValue(okAsync([aTripOverview()]));
  state.settlementService.listOpenMonths.mockReturnValue(
    okAsync([
      anOpenMonth(),
      anOpenMonth({ groupId: OTHER_GROUP_ID, groupName: 'Les Couche-tard' }),
    ]),
  );

  /** The user taps a notification while the app is running. */
  const tap = (target: NotificationTarget) =>
    act(async () => state.notificationService.watchTaps.mock.calls[0]?.[0](target));

  return { ...state, tap };
};

const openApp = async () => {
  const app = createApp();
  await render(<RootNavigation />, { wrapper: app.wrapper });
  await screen.findByTestId('today.screen');

  return app;
};

describe('useNotificationOpening', () => {
  beforeEach(() => setDeviceTime(BEFORE_DEPARTURE));

  afterEach(() => jest.restoreAllMocks());

  it('opens the day of the notification that started the app, once the account is loaded', async () => {
    const { notificationService, profileService, wrapper } = createApp();
    let answer: (profile: Profile) => void = () => undefined;
    profileService.getMyProfile.mockReturnValue(
      ResultAsync.fromSafePromise(
        new Promise<Profile>((resolve) => {
          answer = resolve;
        }),
      ),
    );
    notificationService.watchTaps.mockImplementation((onTap) => {
      onTap(FRIDAY);

      return ok(() => undefined);
    });
    await render(<RootNavigation />, { wrapper });
    await screen.findByTestId('account_setup.screen');
    expect(screen.queryByTestId('day.screen')).toBeNull();

    await act(async () => answer({ firstName: 'Léa' }));

    expect(await screen.findByTestId('day.screen')).toBeTruthy();
    expect(await screen.findByTestId('day.trip_trip-1')).toBeTruthy();
    // The app is under it: closing the day leads somewhere.
    await fireEvent.press(screen.getByTestId('day.close_button'));
    expect(await screen.findByTestId('today.screen')).toBeTruthy();
  });

  it('reads the trips again, since the notification says that they changed', async () => {
    const { tap, tripService } = await openApp();
    await waitFor(() => expect(tripService.listTrips).toHaveBeenCalled());
    const callCount = tripService.listTrips.mock.calls.length;

    await tap(FRIDAY);

    await screen.findByTestId('day.screen');
    await waitFor(() => expect(tripService.listTrips.mock.calls.length).toBeGreaterThan(callCount));
  });

  it('never stacks two days', async () => {
    const { tap } = await openApp();
    await tap(FRIDAY);
    await screen.findByTestId('day.screen');

    await tap({ ...FRIDAY });
    expect(screen.getAllByTestId('day.screen', HIDDEN_TOO)).toHaveLength(1);

    await tap({ ...FRIDAY, date: aLocalDate('2026-12-21') });
    expect(screen.getAllByTestId('day.screen', HIDDEN_TOO)).toHaveLength(1);
    expect(await screen.findByText(/21 décembre/)).toBeTruthy();
  });

  it('goes back to the day already open under another screen', async () => {
    const { tap } = await openApp();
    await tap(FRIDAY);
    await fireEvent.press(await screen.findByTestId('day.propose_button'));
    await screen.findByTestId('propose_trip.screen');

    await tap(FRIDAY);

    await waitFor(() => expect(screen.queryByTestId('propose_trip.screen')).toBeNull());
    expect(screen.getAllByTestId('day.screen', HIDDEN_TOO)).toHaveLength(1);
  });

  it('opens the balances on the group of the notification', async () => {
    const { settlementService, tap } = await openApp();
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([
        aClosedMonth(),
        aClosedMonth({
          groupId: OTHER_GROUP_ID,
          groupName: 'Les Couche-tard',
          transfers: [aTransfer('transfer-2')],
        }),
      ]),
    );

    await tap({ screen: NotificationScreen.BALANCES, groupId: OTHER_GROUP_ID });

    expect(await screen.findByTestId('balances.screen')).toBeTruthy();
    expect(await screen.findByTestId('balances.transfer_transfer-2')).toBeTruthy();
    expect(screen.queryByTestId('today.screen')).toBeNull();
  });

  it('only opens the app for a group the user is no longer in', async () => {
    const { tap } = await openApp();

    await tap({ ...FRIDAY, groupId: toGroupId('group-9')._unsafeUnwrap() });

    expect(screen.getByTestId('today.screen')).toBeTruthy();
    expect(screen.queryByTestId('day.screen')).toBeNull();
  });

  it('drops the notification of whoever is no longer signed in', async () => {
    const { authService, groupService, tap, wrapper } = createApp();
    authService.getSession.mockReturnValue(okAsync(null));
    await render(<RootNavigation />, { wrapper });
    await screen.findByTestId('sign_in.screen');

    await tap(FRIDAY);

    expect(screen.getByTestId('sign_in.screen')).toBeTruthy();
    expect(groupService.listMyGroups).not.toHaveBeenCalled();
  });
});
