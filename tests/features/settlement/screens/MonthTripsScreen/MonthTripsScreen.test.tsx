import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render, screen } from '@testing-library/react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aClosedMonth } from '../../../../utils/settlementFixtures';
import { MonthTripsScreen } from '@/features/settlement/screens/MonthTripsScreen';
import type { RootStackParamList } from '@/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const { groupId, month } = aClosedMonth();

describe('MonthTripsScreen', () => {
  it('shows the trips of the group and of the month it is opened for', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    await render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            component={MonthTripsScreen}
            initialParams={{ groupId, month }}
            name="MonthTrips"
          />
        </Stack.Navigator>
      </NavigationContainer>,
      { wrapper },
    );

    expect(await screen.findByTestId('month_trips.trip_trip-1')).toBeTruthy();
    expect(settlementService.getMonthTrips).toHaveBeenCalledWith(groupId, month);
  });
});
