import { fireEvent, render, screen } from '@testing-library/react-native';

import { anOpenMonth } from '../../../../../../utils/settlementFixtures';
import { OpenMonthCard } from '@/features/settlement/screens/BalancesScreen/components/OpenMonthCard';
import type { OpenMonthItem } from '@/features/settlement/screens/BalancesScreen/types';

const MONTH: OpenMonthItem = {
  id: anOpenMonth().month,
  groupId: anOpenMonth().groupId,
  title: 'Décembre · en cours',
  intro: 'Si on clôturait aujourd’hui, tu devrais',
  amount: '5,34 €',
  details: '2 trajets',
  pendingTrips: null,
  tripsLabel: 'Voir mes trajets de décembre',
};

describe('OpenMonthCard', () => {
  it('shows the balance of the month', async () => {
    await render(<OpenMonthCard month={MONTH} onOpenTrips={jest.fn()} scope="balances" />);

    expect(screen.getByTestId('balances.month_2026-12.amount')).toHaveTextContent('5,34 €');
    expect(screen.queryByTestId('balances.month_2026-12.pending_trips')).toBeNull();
  });

  it('tells which trips do not count yet', async () => {
    const month = { ...MONTH, pendingTrips: '1 trajet à valider' };
    await render(<OpenMonthCard month={month} onOpenTrips={jest.fn()} scope="balances" />);

    expect(screen.getByTestId('balances.month_2026-12.pending_trips')).toHaveTextContent(
      '1 trajet à valider',
    );
  });

  it('opens the trips behind the balance', async () => {
    const onOpenTrips = jest.fn();
    await render(<OpenMonthCard month={MONTH} onOpenTrips={onOpenTrips} scope="balances" />);

    await fireEvent.press(screen.getByTestId('balances.month_2026-12.trips_button'));

    expect(onOpenTrips).toHaveBeenCalledTimes(1);
  });

  it('has nothing to open before the first trip', async () => {
    const month = { ...MONTH, tripsLabel: null };
    await render(<OpenMonthCard month={month} onOpenTrips={jest.fn()} scope="balances" />);

    expect(screen.queryByTestId('balances.month_2026-12.trips_button')).toBeNull();
  });
});
