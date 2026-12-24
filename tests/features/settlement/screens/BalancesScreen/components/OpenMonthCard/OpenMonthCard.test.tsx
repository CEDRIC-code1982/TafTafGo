import { render, screen } from '@testing-library/react-native';

import { OpenMonthCard } from '@/features/settlement/screens/BalancesScreen/components/OpenMonthCard';
import type { OpenMonthItem } from '@/features/settlement/screens/BalancesScreen/types';

const MONTH: OpenMonthItem = {
  id: '2026-12',
  title: 'Décembre · en cours',
  intro: 'Si on clôturait aujourd’hui, tu devrais',
  amount: '5,34 €',
  details: '2 trajets',
  pendingTrips: null,
};

describe('OpenMonthCard', () => {
  it('shows the balance of the month', async () => {
    await render(<OpenMonthCard month={MONTH} scope="balances" />);

    expect(screen.getByTestId('balances.month_2026-12.amount')).toHaveTextContent('5,34 €');
    expect(screen.queryByTestId('balances.month_2026-12.pending_trips')).toBeNull();
  });

  it('tells which trips do not count yet', async () => {
    const month = { ...MONTH, pendingTrips: '1 trajet à valider' };
    await render(<OpenMonthCard month={month} scope="balances" />);

    expect(screen.getByTestId('balances.month_2026-12.pending_trips')).toHaveTextContent(
      '1 trajet à valider',
    );
  });
});
