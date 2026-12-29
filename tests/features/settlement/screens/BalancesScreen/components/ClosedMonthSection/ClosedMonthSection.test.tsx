import { fireEvent, render, screen } from '@testing-library/react-native';

import { aClosedMonth, aTransfer } from '../../../../../../utils/settlementFixtures';
import { ClosedMonthSection } from '@/features/settlement/screens/BalancesScreen/components/ClosedMonthSection';
import { toBalancesContent } from '@/features/settlement/screens/BalancesScreen/helper';
import type { ClosedMonthItem } from '@/features/settlement/screens/BalancesScreen/types';
import { PaymentAction } from '@/state';

const EMPTY_MONTH: ClosedMonthItem = {
  id: aClosedMonth().month,
  groupId: aClosedMonth().groupId,
  title: 'Novembre',
  progress: null,
  transfers: [],
  tripsLabel: 'Voir mes trajets de novembre',
};
const TRANSFERS = [aTransfer('transfer-1'), aTransfer('transfer-2')];
const [TRANSFER, OTHER_TRANSFER] =
  toBalancesContent([], [aClosedMonth({ transfers: TRANSFERS })], null, undefined).closedMonths[0]
    ?.transfers ?? [];

describe('ClosedMonthSection', () => {
  it('opens the trips behind the transfers', async () => {
    const onOpenTrips = jest.fn();
    await render(
      <ClosedMonthSection
        month={EMPTY_MONTH}
        onAnswer={jest.fn()}
        onOpenTrips={onOpenTrips}
        scope="balances"
      />,
    );

    await fireEvent.press(screen.getByTestId('balances.closed_month_2026-11.trips_button'));

    expect(onOpenTrips).toHaveBeenCalledTimes(1);
  });

  it('says that a month without any transfer has nothing to settle', async () => {
    await render(
      <ClosedMonthSection
        month={EMPTY_MONTH}
        onAnswer={jest.fn()}
        onOpenTrips={jest.fn()}
        scope="balances"
      />,
    );

    expect(screen.getByTestId('balances.closed_month_2026-11.title')).toHaveTextContent('Novembre');
    expect(screen.getByTestId('balances.closed_month_2026-11.empty')).toBeTruthy();
    expect(screen.queryByTestId('balances.closed_month_2026-11.progress')).toBeNull();
  });

  it('shows its progress, and tells which transfer is answered', async () => {
    const onAnswer = jest.fn();
    const transfers = [TRANSFER, OTHER_TRANSFER].flatMap((transfer) => transfer ?? []);
    const month = { ...EMPTY_MONTH, progress: '0 sur 2 réglé', transfers };
    await render(
      <ClosedMonthSection
        month={month}
        onAnswer={onAnswer}
        onOpenTrips={jest.fn()}
        scope="balances"
      />,
    );

    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-2.declare_button'));

    expect(screen.getByTestId('balances.closed_month_2026-11.progress')).toHaveTextContent(
      '0 sur 2 réglé',
    );
    expect(screen.queryByTestId('balances.closed_month_2026-11.empty')).toBeNull();
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalledWith(OTHER_TRANSFER, PaymentAction.DECLARE);
  });
});
