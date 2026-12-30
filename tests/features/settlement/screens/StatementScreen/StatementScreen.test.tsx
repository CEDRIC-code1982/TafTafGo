import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { errAsync, ok, ResultAsync, type Result } from 'neverthrow';
import { View } from 'react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aClosedMonth } from '../../../../utils/settlementFixtures';
import { StatementScreen } from '@/features/settlement/screens/StatementScreen';
import type { RootStackParamList } from '@/navigation/types';
import { DomainErrorCode, type StatementError } from '@taftafgo/domain/types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const { groupId, month } = aClosedMonth();

const MonthScreen = () => <View testID="month.screen" />;

/** The statement screen, opened over the screen of its month. */
const renderStatement = async () => {
  const state = createAccountStateWrapper();
  await render(
    <NavigationContainer
      initialState={{
        index: 1,
        routes: [
          { name: 'MonthTrips', params: { groupId, month } },
          { name: 'Statement', params: { groupId, month } },
        ],
      }}
    >
      <Stack.Navigator>
        <Stack.Screen component={MonthScreen} name="MonthTrips" />
        <Stack.Screen component={StatementScreen} name="Statement" />
      </Stack.Navigator>
    </NavigationContainer>,
    { wrapper: state.wrapper },
  );

  return state;
};

const submitNames = async () => {
  await fireEvent.changeText(await screen.findByTestId('statement.employee_input'), 'Alix');
  await fireEvent.changeText(screen.getByTestId('statement.employer_input'), 'Atelier');
  await fireEvent.press(screen.getByTestId('statement.submit_button'));
};

describe('StatementScreen', () => {
  it('creates the statement of the group and of the month it is opened for', async () => {
    const { statementService } = await renderStatement();

    await submitNames();

    await waitFor(() =>
      expect(statementService.createStatement).toHaveBeenCalledWith({
        groupId,
        month,
        employeeName: 'Alix',
        employerName: 'Atelier',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    );
  });

  it('cannot be left while the statement is being created, only afterwards', async () => {
    const { statementService } = await renderStatement();
    let finish: (result: Result<void, StatementError>) => void = () => undefined;
    statementService.createStatement.mockReturnValue(
      new ResultAsync(
        new Promise<Result<void, StatementError>>((resolve) => {
          finish = resolve;
        }),
      ),
    );
    await submitNames();
    await waitFor(() => expect(screen.getByTestId('statement.submit_button')).toBeDisabled());

    await fireEvent.press(screen.getByTestId('statement.close_button'));
    expect(screen.getByTestId('statement.screen')).toBeTruthy();

    await act(async () => {
      finish(ok(undefined));
    });
    await waitFor(() => expect(screen.getByTestId('statement.submit_button')).toBeEnabled());
    await fireEvent.press(screen.getByTestId('statement.close_button'));

    await waitFor(() => expect(screen.queryByTestId('statement.screen')).toBeNull());
    expect(screen.getByTestId('month.screen')).toBeTruthy();
  });

  it('can be left after a failure', async () => {
    const { statementService } = await renderStatement();
    statementService.createStatement.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    await submitNames();
    expect(await screen.findByTestId('statement.error_banner')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('statement.close_button'));

    await waitFor(() => expect(screen.queryByTestId('statement.screen')).toBeNull());
  });
});
