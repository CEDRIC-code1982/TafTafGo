import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { err, ok, okAsync } from 'neverthrow';
import { Alert } from 'react-native';

import { AFTER_DEPARTURE, BEFORE_DEPARTURE, setDeviceTime } from '../../../../utils/deviceTime';
import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import { ProposeTripScreen } from '@/features/today/screens/ProposeTripScreen';
import { ValidateTripScreen } from '@/features/today/screens/ValidateTripScreen';
import { TabNavigation } from '@/navigation/TabNavigation';
import type { RootStackParamList } from '@/navigation/types';
import { DomainErrorCode, MemberRole, toGroupId, toTripId } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderTodayStack = async (wrapper: ReturnType<typeof createAccountStateWrapper>['wrapper']) =>
  render(
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen component={TabNavigation} name="Tabs" />
        <Stack.Screen component={ProposeTripScreen} name="ProposeTrip" />
        <Stack.Screen component={ValidateTripScreen} name="ValidateTrip" />
      </Stack.Navigator>
    </NavigationContainer>,
    { wrapper },
  );

describe('TodayScreen', () => {
  beforeEach(() => setDeviceTime(BEFORE_DEPARTURE));

  afterEach(() => jest.restoreAllMocks());

  it('wires its ViewModel to its view: the cars of the day show up', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listTrips.mockReturnValue(okAsync([aTripOverview()]));

    await renderTodayStack(wrapper);

    expect(await screen.findByTestId('today.trip_trip-1.title')).toHaveTextContent('Léa conduit');
    expect(screen.getByTestId('today.day_label')).toHaveTextContent('Vendredi 18 décembre');
  });

  it('opens « Je conduis », then confirms the trip offered once back on the day', async () => {
    const { groupService, tripService, wrapper } = createAccountStateWrapper();
    groupService.listMyGroups.mockReturnValue(
      okAsync([
        {
          id: toGroupId('group-1')._unsafeUnwrap(),
          name: 'Les Lève-tôt',
          role: MemberRole.ADMIN,
          memberCount: 3,
        },
      ]),
    );
    tripService.previewFullCar.mockReturnValue(
      ok({
        participantCount: 4,
        passengerShareCents: aMoney(200),
        driverShareCents: aMoney(200),
        isEven: true,
      }),
    );
    tripService.proposeTrip.mockReturnValue(okAsync(toTripId('trip-9')._unsafeUnwrap()));
    await renderTodayStack(wrapper);

    await fireEvent.press(await screen.findByTestId('today.drive_button'));
    await fireEvent.changeText(await screen.findByTestId('propose_trip.price_input'), '8');
    await fireEvent.press(screen.getByTestId('propose_trip.submit_button'));

    expect(await screen.findByTestId('today.confirmation_banner_button')).toHaveTextContent(
      'Trajet proposé pour vendredi 18 décembre.',
    );
    await fireEvent.press(screen.getByTestId('today.confirmation_banner_button'));
    await waitFor(() =>
      expect(screen.queryByTestId('today.confirmation_banner_button')).toBeNull(),
    );
  });

  it('opens my trip from its card, and cancels it once the native alert is confirmed', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { tripService, wrapper } = createAccountStateWrapper();
    const passengers = [aParticipant('claire', 'Claire'), aParticipant('paul', 'Paul')];
    const trip = aTripOverview({
      driver: aParticipant('me', 'Sam', true),
      isMeAboard: true,
      passengers,
    });
    tripService.listTrips.mockImplementation((_from, to) =>
      okAsync(to >= '2026-12-18' ? [trip] : []),
    );
    tripService.previewFullCar.mockReturnValue(err({ code: DomainErrorCode.UNEXPECTED }));
    tripService.cancelTrip.mockReturnValue(okAsync(undefined));
    await renderTodayStack(wrapper);

    await fireEvent.press(await screen.findByTestId('today.trip_trip-1.edit_button'));
    await fireEvent.press(await screen.findByTestId('propose_trip.cancel_trip_button'));

    expect(alert).toHaveBeenCalledWith(
      'Annuler ce trajet ?',
      expect.stringContaining('préviens aussi Claire et Paul'),
      expect.any(Array),
    );
    expect(tripService.cancelTrip).not.toHaveBeenCalled();

    tripService.listTrips.mockReturnValue(okAsync([]));
    const confirmButton = alert.mock.calls[0]?.[2]?.find((b) => b.style === 'destructive');
    await act(async () => {
      confirmButton?.onPress?.();
    });

    expect(await screen.findByTestId('today.confirmation_banner_button')).toHaveTextContent(
      'Trajet annulé pour vendredi 18 décembre.',
    );
    expect(tripService.cancelTrip).toHaveBeenCalledWith('trip-1', ['claire', 'paul']);
    expect(screen.queryByTestId('today.trip_trip-1')).toBeNull();
  });

  it('opens my trip once it has left, and confirms its validation back on the day', async () => {
    setDeviceTime(AFTER_DEPARTURE);
    const { tripService, wrapper } = createAccountStateWrapper();
    const trip = aTripOverview({
      driver: aParticipant('me', 'Sam', true),
      isMeAboard: true,
      passengers: [aParticipant('claire', 'Claire')],
    });
    tripService.listTrips.mockImplementation((from) =>
      okAsync(from === '2026-12-18' ? [trip] : []),
    );
    tripService.splitCost.mockReturnValue(err({ code: DomainErrorCode.UNEXPECTED }));
    tripService.validateTrip.mockReturnValue(okAsync(undefined));
    await renderTodayStack(wrapper);

    await fireEvent.press(await screen.findByTestId('today.trip_trip-1.validate_button'));
    await fireEvent.press(await screen.findByTestId('validate_trip.submit_button'));

    expect(await screen.findByTestId('today.confirmation_banner_button')).toHaveTextContent(
      'Trajet de vendredi 18 décembre validé.',
    );
    expect(tripService.validateTrip).toHaveBeenCalledTimes(1);
  });

  it('closes « Je conduis » without offering anything', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    await renderTodayStack(wrapper);

    await fireEvent.press(await screen.findByTestId('today.drive_button'));
    await fireEvent.press(await screen.findByTestId('propose_trip.close_button'));

    await waitFor(() => expect(screen.queryByTestId('propose_trip.screen')).toBeNull());
    expect(tripService.proposeTrip).not.toHaveBeenCalled();
    expect(screen.queryByTestId('today.confirmation_banner_button')).toBeNull();
  });
});
