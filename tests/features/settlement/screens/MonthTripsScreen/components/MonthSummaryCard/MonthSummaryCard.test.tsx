import { render, screen } from '@testing-library/react-native';

import { MonthSummaryCard } from '@/features/settlement/screens/MonthTripsScreen/components/MonthSummaryCard';
import type { MonthSummaryItem } from '@/features/settlement/screens/MonthTripsScreen/types';

const SUMMARY: MonthSummaryItem = {
  passengerLabel: 'Tes parts · 9 trajets en passager',
  passengerAmount: '−24,03 €',
  driverLabel: 'Tes passagers · 3 trajets en conducteur',
  driverAmount: '+16,02 €',
  balanceAmount: '−8,01 €',
};

describe('MonthSummaryCard', () => {
  it('shows both totals, then their difference', async () => {
    await render(<MonthSummaryCard scope="month_trips" summary={SUMMARY} />);

    expect(screen.getByTestId('month_trips.summary.passenger_amount')).toHaveTextContent(
      SUMMARY.passengerAmount,
    );
    expect(screen.getByTestId('month_trips.summary.driver_amount')).toHaveTextContent(
      SUMMARY.driverAmount,
    );
    expect(screen.getByTestId('month_trips.summary.balance_amount')).toHaveTextContent(
      SUMMARY.balanceAmount,
    );
  });
});
