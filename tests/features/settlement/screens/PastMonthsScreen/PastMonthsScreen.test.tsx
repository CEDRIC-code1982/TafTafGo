import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render, screen } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aClosedMonth, aPastMonth } from '../../../../utils/settlementFixtures';
import { PastMonthsScreen } from '@/features/settlement/screens/PastMonthsScreen';
import type { RootStackParamList } from '@/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const { groupId } = aClosedMonth();

describe('PastMonthsScreen', () => {
  it('shows the past months of the group it is opened for', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listPastMonths.mockReturnValue(okAsync([aPastMonth()]));
    await render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen
            component={PastMonthsScreen}
            initialParams={{ groupId }}
            name="PastMonths"
          />
        </Stack.Navigator>
      </NavigationContainer>,
      { wrapper },
    );

    expect(await screen.findByTestId('past_months.month_2026-11_item')).toBeTruthy();
    expect(settlementService.listPastMonths).toHaveBeenCalledWith(groupId);
  });
});
