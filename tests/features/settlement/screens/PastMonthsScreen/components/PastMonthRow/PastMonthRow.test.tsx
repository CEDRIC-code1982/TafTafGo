import { fireEvent, render, screen } from '@testing-library/react-native';

import { aPastMonth, aTransfer } from '../../../../../../utils/settlementFixtures';
import { PastMonthRow } from '@/features/settlement/screens/PastMonthsScreen/components/PastMonthRow';
import { toPastMonthsContent } from '@/features/settlement/screens/PastMonthsScreen/helper';
import type { PastMonthItem } from '@/features/settlement/screens/PastMonthsScreen/types';
import { FR } from '@/locales';
import type { PastMonth } from '@taftafgo/domain/types';

const ROW = 'past_months.month_2026-11';

const toItems = (overrides: Partial<PastMonth>): PastMonthItem[] =>
  toPastMonthsContent([aPastMonth(overrides)], undefined).years.flatMap((y) => y.months);

const renderRow = async (overrides: Partial<PastMonth> = {}, isExpanded = true) => {
  const onOpenTrips = jest.fn();
  const onToggle = jest.fn();
  await render(
    <>
      {toItems(overrides).map((month) => (
        <PastMonthRow
          isExpanded={isExpanded}
          key={month.id}
          month={month}
          onOpenTrips={onOpenTrips}
          onToggle={onToggle}
          scope="past_months"
        />
      ))}
    </>,
  );

  return { onOpenTrips, onToggle };
};

describe('PastMonthRow', () => {
  it('hides the details of a folded month, and asks to unfold it', async () => {
    const { onToggle } = await renderRow({}, false);
    expect(screen.queryByTestId(`${ROW}.details`)).toBeNull();
    expect(screen.getByTestId(`${ROW}_item`)).toBeCollapsed();

    await fireEvent.press(screen.getByTestId(`${ROW}_item`));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('shows the payments of an unsettled month to read only, and where to settle them', async () => {
    await renderRow({ transfers: [aTransfer('transfer-1')] });

    expect(screen.getByTestId(`${ROW}_item`)).toBeExpanded();
    expect(screen.getByTestId(`${ROW}.progress`)).toHaveTextContent(FR.balances.settledCount(0, 1));
    expect(screen.getByTestId('past_months.transfer_transfer-1')).toBeTruthy();
    expect(screen.getByTestId(`${ROW}.to_settle`)).toHaveTextContent(
      FR.pastMonths.settleFromBalances,
    );
    // The line itself and the way to the trips: nothing to answer about the payment.
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('says that nobody owed anything, and opens the trips of the month', async () => {
    const { onOpenTrips } = await renderRow();

    expect(screen.getByTestId(`${ROW}.progress`)).toHaveTextContent(FR.balances.nothingToSettle);
    expect(screen.queryByTestId(`${ROW}.to_settle`)).toBeNull();

    await fireEvent.press(screen.getByTestId(`${ROW}.trips_button`));
    expect(onOpenTrips).toHaveBeenCalledTimes(1);
  });

  it('has no trips to open when the user had none that month', async () => {
    await renderRow({ tripCount: 0 });

    expect(screen.getByTestId(`${ROW}.details`)).toBeTruthy();
    expect(screen.queryByTestId(`${ROW}.trips_button`)).toBeNull();
  });
});
