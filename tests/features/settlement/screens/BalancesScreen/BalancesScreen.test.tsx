import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';
import { Alert } from 'react-native';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import {
  aClosedMonth,
  anOpenMonth,
  aTransfer,
  LEA,
  ME,
} from '../../../../utils/settlementFixtures';
import { BalancesScreen } from '@/features/settlement/screens/BalancesScreen';
import type { TabParamList } from '@/navigation/types';
import { toGroupId, TransferStatus } from '@taftafgo/domain/types';

const Tab = createBottomTabNavigator<TabParamList>();
const OTHER_GROUP = {
  groupId: toGroupId('group-2')._unsafeUnwrap(),
  groupName: 'Les Couche-tard',
};
/** What Léa says she paid to the user. */
const DECLARED = aTransfer('transfer-1', {
  debtor: LEA,
  creditor: ME,
  status: TransferStatus.DECLARED,
});

/** The screen in a tab, which gives it its navigation and its route. */
const BalancesTab = () => (
  <NavigationContainer>
    <Tab.Navigator>
      <Tab.Screen component={BalancesScreen} name="Balances" />
    </Tab.Navigator>
  </NavigationContainer>
);

/** The screen with the payment of Léa to check. */
const renderDeclaredPayment = async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const { settlementService, wrapper } = createAccountStateWrapper();
  settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));
  settlementService.listClosedMonths.mockReturnValue(
    okAsync([aClosedMonth({ transfers: [DECLARED] })]),
  );
  settlementService.confirmPayment.mockReturnValue(okAsync(undefined));
  settlementService.refusePayment.mockReturnValue(okAsync(undefined));
  await render(<BalancesTab />, { wrapper });
  await screen.findByTestId('balances.transfer_transfer-1');

  return { alert, settlementService };
};

describe('BalancesScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('confirms a payment only once the user validates', async () => {
    const { alert, settlementService } = await renderDeclaredPayment();

    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-1.confirm_button'));
    expect(settlementService.confirmPayment).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    await act(async () => {
      buttons.find((button) => button.style !== 'cancel')?.onPress?.();
    });

    await waitFor(() => expect(settlementService.confirmPayment).toHaveBeenCalledWith(DECLARED.id));
  });

  it('confirms nothing when the user changes their mind', async () => {
    const { alert, settlementService } = await renderDeclaredPayment();

    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-1.confirm_button'));
    const buttons = alert.mock.calls[0]?.[2] ?? [];
    await act(async () => {
      buttons.find((button) => button.style === 'cancel')?.onPress?.();
    });

    expect(buttons).toHaveLength(2);
    expect(settlementService.confirmPayment).not.toHaveBeenCalled();
  });

  it('refuses a payment at once, since it can be declared again', async () => {
    const { alert, settlementService } = await renderDeclaredPayment();

    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-1.refuse_button'));

    await waitFor(() => expect(settlementService.refusePayment).toHaveBeenCalledWith(DECLARED.id));
    expect(alert).not.toHaveBeenCalled();
  });

  it('shows the balances of the group the user picks', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listOpenMonths.mockReturnValue(
      okAsync([anOpenMonth(), anOpenMonth(OTHER_GROUP)]),
    );
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([aClosedMonth({ ...OTHER_GROUP, transfers: [DECLARED] })]),
    );
    await render(<BalancesTab />, { wrapper });
    await screen.findByTestId('balances.month_2026-12');
    expect(screen.queryByTestId('balances.transfer_transfer-1')).toBeNull();

    await fireEvent.press(screen.getByTestId('balances.group_group-2'));

    expect(await screen.findByTestId('balances.transfer_transfer-1')).toBeTruthy();
  });
});
