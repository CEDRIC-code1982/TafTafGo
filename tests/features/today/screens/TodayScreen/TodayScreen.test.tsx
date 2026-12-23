import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ok, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aMoney, aTripOverview } from '../../../../utils/tripFixtures';
import { ProposeTripScreen } from '@/features/today/screens/ProposeTripScreen';
import { TodayScreen } from '@/features/today/screens/TodayScreen';
import type { RootStackParamList } from '@/navigation/types';
import { MemberRole, toGroupId, toTripId } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const renderTodayStack = async (wrapper: ReturnType<typeof createAccountStateWrapper>['wrapper']) =>
  render(
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen component={TodayScreen} name="Today" />
        <Stack.Screen component={ProposeTripScreen} name="ProposeTrip" />
      </Stack.Navigator>
    </NavigationContainer>,
    { wrapper },
  );

describe('TodayScreen', () => {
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

    expect(await screen.findByTestId('today.proposed_banner_button')).toHaveTextContent(
      'Trajet proposé pour vendredi 18 décembre.',
    );
    await fireEvent.press(screen.getByTestId('today.proposed_banner_button'));
    await waitFor(() => expect(screen.queryByTestId('today.proposed_banner_button')).toBeNull());
  });

  it('closes « Je conduis » without offering anything', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    await renderTodayStack(wrapper);

    await fireEvent.press(await screen.findByTestId('today.drive_button'));
    await fireEvent.press(await screen.findByTestId('propose_trip.close_button'));

    await waitFor(() => expect(screen.queryByTestId('propose_trip.screen')).toBeNull());
    expect(tripService.proposeTrip).not.toHaveBeenCalled();
    expect(screen.queryByTestId('today.proposed_banner_button')).toBeNull();
  });
});
