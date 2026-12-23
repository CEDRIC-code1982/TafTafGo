import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { err, okAsync } from 'neverthrow';
import { Alert } from 'react-native';

import { AFTER_DEPARTURE, setDeviceTime } from '../../../../utils/deviceTime';
import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import { ValidateTripScreen } from '@/features/today/screens/ValidateTripScreen';
import { FR } from '@/locales';
import { TabNavigation } from '@/navigation/TabNavigation';
import type { RootStackParamList } from '@/navigation/types';
import { DomainErrorCode } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const MY_TRIP = aTripOverview({
  driver: aParticipant('me', 'Sam', true),
  isMeAboard: true,
  passengers: [aParticipant('claire', 'Claire')],
});

/** Opens the form from the card of the trip, as its driver does. */
const openForm = async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const { tripService, wrapper } = createAccountStateWrapper();
  tripService.listTrips.mockImplementation((_from, to) =>
    okAsync(to >= MY_TRIP.date ? [MY_TRIP] : []),
  );
  tripService.splitCost.mockReturnValue(err({ code: DomainErrorCode.UNEXPECTED }));
  tripService.validateTrip.mockReturnValue(okAsync(undefined));
  tripService.cancelTrip.mockReturnValue(okAsync(undefined));
  await render(
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen component={TabNavigation} name="Tabs" />
        <Stack.Screen component={ValidateTripScreen} name="ValidateTrip" />
      </Stack.Navigator>
    </NavigationContainer>,
    { wrapper },
  );
  await fireEvent.press(await screen.findByTestId('today.trip_trip-1.validate_button'));
  await screen.findByTestId('validate_trip.submit_button');

  /** Taps a button of the last native alert. */
  const pressAlertButton = async (label: string) => {
    const button = alert.mock.lastCall?.[2]?.find((b) => b.text === label);
    await act(async () => button?.onPress?.());
  };

  return { alert, pressAlertButton, tripService };
};

describe('ValidateTripScreen', () => {
  beforeEach(() => setDeviceTime(AFTER_DEPARTURE));

  afterEach(() => jest.restoreAllMocks());

  it('validates right away when someone rode', async () => {
    const { alert, tripService } = await openForm();

    await fireEvent.press(screen.getByTestId('validate_trip.submit_button'));

    await waitFor(() => expect(screen.queryByTestId('validate_trip.screen')).toBeNull());
    expect(alert).not.toHaveBeenCalled();
    expect(tripService.validateTrip).toHaveBeenCalledWith(MY_TRIP, ['claire']);
  });

  it('asks before it validates a trip without any passenger left', async () => {
    const { alert, pressAlertButton, tripService } = await openForm();
    await fireEvent.press(screen.getByTestId('validate_trip.passenger_claire'));

    await fireEvent.press(screen.getByTestId('validate_trip.submit_button'));

    expect(alert).toHaveBeenCalledWith(
      FR.validateTrip.aloneTitle,
      FR.validateTrip.aloneText,
      expect.any(Array),
    );
    expect(tripService.validateTrip).not.toHaveBeenCalled();

    await pressAlertButton(FR.validateTrip.aloneConfirm);

    await waitFor(() => expect(tripService.validateTrip).toHaveBeenCalledWith(MY_TRIP, []));
  });

  it('asks before it cancels a trip that did not take place, then confirms it', async () => {
    const { alert, pressAlertButton, tripService } = await openForm();

    await fireEvent.press(screen.getByTestId('validate_trip.not_held_button'));

    expect(alert).toHaveBeenCalledWith(
      FR.validateTrip.notHeldTitle,
      FR.validateTrip.notHeldText,
      expect.any(Array),
    );
    expect(tripService.cancelTrip).not.toHaveBeenCalled();

    await pressAlertButton(FR.validateTrip.notHeldConfirm);

    expect(await screen.findByTestId('today.confirmation_banner_button')).toBeTruthy();
    expect(tripService.cancelTrip).toHaveBeenCalledWith('trip-1', ['claire']);
  });

  it('closes without changing anything', async () => {
    const { tripService } = await openForm();

    await fireEvent.press(screen.getByTestId('validate_trip.close_button'));

    await waitFor(() => expect(screen.queryByTestId('validate_trip.screen')).toBeNull());
    expect(tripService.validateTrip).not.toHaveBeenCalled();
  });
});
