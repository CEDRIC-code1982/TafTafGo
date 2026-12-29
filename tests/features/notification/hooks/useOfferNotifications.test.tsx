import { defaultScheduler, notifyManager } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { errAsync, ok, okAsync, ResultAsync } from 'neverthrow';

import { BEFORE_DEPARTURE, setDeviceTime } from '../../../utils/deviceTime';
import { createAccountStateWrapper } from '../../../utils/fakeServices';
import { aClosedMonth, anOpenMonth, aTransfer } from '../../../utils/settlementFixtures';
import { aMoney, aTripOverview } from '../../../utils/tripFixtures';
import { FR } from '@/locales';
import { RootNavigation } from '@/navigation';
import {
  DomainErrorCode,
  MemberRole,
  NotificationStatus,
  toGroupId,
  toTripId,
} from '@taftafgo/domain/types';

const HIDDEN_TOO = { includeHiddenElements: true };
const TODAY_JOIN_BUTTON = 'today.trip_trip-1.join_button';

/** The app of a member of one group, on a phone that has not been asked for anything yet. */
const openApp = async (isInvitationDue = true) => {
  const state = createAccountStateWrapper();
  state.groupService.listMyGroups.mockReturnValue(
    okAsync([
      {
        id: toGroupId('group-1')._unsafeUnwrap(),
        name: 'Les Lève-tôt',
        role: MemberRole.MEMBER,
        memberCount: 3,
      },
    ]),
  );
  state.notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ASKABLE));
  state.notificationService.isInvitationDue.mockReturnValue(okAsync(isInvitationDue));
  state.tripService.listTrips.mockReturnValue(okAsync([aTripOverview()]));
  state.tripService.joinTrip.mockReturnValue(okAsync(undefined));
  state.tripService.proposeTrip.mockReturnValue(okAsync(toTripId('trip-9')._unsafeUnwrap()));
  state.tripService.previewFullCar.mockReturnValue(
    ok({
      participantCount: 4,
      passengerShareCents: aMoney(200),
      driverShareCents: aMoney(200),
      isEven: true,
    }),
  );
  state.settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));
  await render(<RootNavigation />, { wrapper: state.wrapper });
  await screen.findByTestId(TODAY_JOIN_BUTTON);

  return state;
};

const submitTrip = async () => {
  await fireEvent.changeText(await screen.findByTestId('propose_trip.price_input'), '8');
  await fireEvent.press(screen.getByTestId('propose_trip.submit_button'));
};

const expectInvitation = async (text: string) => {
  expect(await screen.findByTestId('enable_notifications.text')).toHaveTextContent(text);
};

const expectNoInvitation = () => {
  expect(screen.queryByTestId('enable_notifications.screen', HIDDEN_TOO)).toBeNull();
};

describe('useOfferNotifications', () => {
  beforeEach(() => setDeviceTime(BEFORE_DEPARTURE));

  afterEach(() => {
    notifyManager.setScheduler(defaultScheduler);
    jest.restoreAllMocks();
  });

  it('never shows the invitation when the app opens', async () => {
    const { notificationService } = await openApp();

    await waitFor(() => expect(notificationService.isInvitationDue).toHaveBeenCalled());
    expectNoInvitation();
  });

  it('invites the passenger who has just taken a seat, then goes back to the day', async () => {
    await openApp();

    await fireEvent.press(screen.getByTestId(TODAY_JOIN_BUTTON));

    await expectInvitation(FR.notifications.invitePassenger);
    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));
    await waitFor(expectNoInvitation);
    expect(screen.getByTestId('today.screen')).toBeTruthy();
  });

  it('invites once per phone', async () => {
    const { notificationService, tripService } = await openApp();
    await fireEvent.press(screen.getByTestId(TODAY_JOIN_BUTTON));
    await expectInvitation(FR.notifications.invitePassenger);
    await fireEvent.press(screen.getByTestId('enable_notifications.close_button'));
    await waitFor(expectNoInvitation);
    expect(notificationService.postponeInvitation).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId(TODAY_JOIN_BUTTON));

    await waitFor(() => expect(tripService.joinTrip).toHaveBeenCalledTimes(2));
    expectNoInvitation();
  });

  it('stays quiet when the seat was not taken', async () => {
    const { tripService } = await openApp();
    tripService.joinTrip.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await fireEvent.press(screen.getByTestId(TODAY_JOIN_BUTTON));

    await waitFor(() => expect(tripService.joinTrip).toHaveBeenCalledTimes(1));
    expectNoInvitation();
  });

  it('stays quiet on a phone that was already asked', async () => {
    const { tripService } = await openApp(false);

    await fireEvent.press(screen.getByTestId(TODAY_JOIN_BUTTON));

    await waitFor(() => expect(tripService.joinTrip).toHaveBeenCalledTimes(1));
    expectNoInvitation();
  });

  it('never covers a form opened while the seat was being saved', async () => {
    const { tripService } = await openApp();
    let saveSeat: () => void = () => undefined;
    tripService.joinTrip.mockReturnValue(
      ResultAsync.fromSafePromise(
        new Promise<void>((resolve) => {
          saveSeat = resolve;
        }),
      ),
    );
    await fireEvent.press(screen.getByTestId(TODAY_JOIN_BUTTON));
    await fireEvent.press(screen.getByTestId('today.drive_button'));
    await screen.findByTestId('propose_trip.screen');

    await act(async () => saveSeat());

    expect(screen.getByTestId('propose_trip.screen')).toBeTruthy();
    expectNoInvitation();
  });

  it('invites the driver who has just offered a trip, once the form is closed', async () => {
    await openApp();
    await fireEvent.press(screen.getByTestId('today.drive_button'));

    await submitTrip();

    await expectInvitation(FR.notifications.inviteDriver);
    expect(screen.queryByTestId('propose_trip.screen', HIDDEN_TOO)).toBeNull();
    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));
    expect(await screen.findByTestId('today.screen')).toBeTruthy();
  });

  it('invites from the day of the week, for a seat', async () => {
    await openApp();
    await fireEvent.press(screen.getByTestId('tabs.week_tab'));
    await fireEvent.press(await screen.findByTestId('week.day_2026-12-18'));

    await fireEvent.press(await screen.findByTestId('day.trip_trip-1.join_button'));

    await expectInvitation(FR.notifications.invitePassenger);
    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));
    expect(await screen.findByTestId('day.screen')).toBeTruthy();
  });

  it('invites from the week, for a trip offered there', async () => {
    await openApp();
    await fireEvent.press(screen.getByTestId('tabs.week_tab'));
    await fireEvent.press(await screen.findByTestId('week.day_2026-12-18'));
    await fireEvent.press(await screen.findByTestId('day.propose_button'));

    await submitTrip();

    await expectInvitation(FR.notifications.inviteDriver);
    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));
    expect(await screen.findByTestId('week.screen')).toBeTruthy();
    expect(screen.queryByTestId('day.screen', HIDDEN_TOO)).toBeNull();
  });

  it('invites whoever has a payment to make, on the balances', async () => {
    const { settlementService } = await openApp();
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([aClosedMonth({ transfers: [aTransfer('transfer-1')] })]),
    );
    expectNoInvitation();

    await fireEvent.press(screen.getByTestId('tabs.balances_tab'));

    await expectInvitation(FR.notifications.invitePassenger);
    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));
    await waitFor(expectNoInvitation);
    expect(screen.getByTestId('balances.screen')).toBeTruthy();
  });

  it('does not come back on the balances when it is closed at once', async () => {
    const { settlementService } = await openApp();
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([aClosedMonth({ transfers: [aTransfer('transfer-1')] })]),
    );
    // The screens hear of a new answer a moment after the cache has it: « Plus tard » is pressed
    // in between.
    notifyManager.setScheduler((notify) => setTimeout(notify, 300));

    await fireEvent.press(screen.getByTestId('tabs.balances_tab'));
    await expectInvitation(FR.notifications.invitePassenger);
    await fireEvent.press(screen.getByTestId('enable_notifications.later_button'));

    await waitFor(expectNoInvitation);
    expect(screen.getByTestId('balances.screen')).toBeTruthy();
  });

  it('stays quiet on balances without anything to pay', async () => {
    await openApp();

    await fireEvent.press(screen.getByTestId('tabs.balances_tab'));

    expect(await screen.findByTestId('balances.list')).toBeTruthy();
    expectNoInvitation();
  });
});
