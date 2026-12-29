import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { aMonth, aPastMonth } from '../../../../utils/settlementFixtures';
import { toPastMonthsContent } from '@/features/settlement/screens/PastMonthsScreen/helper';
import { PastMonthsView } from '@/features/settlement/screens/PastMonthsScreen/PastMonthsView';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

type PastMonthsViewProps = ComponentProps<typeof PastMonthsView>;

const CONTENT = toPastMonthsContent(
  [aPastMonth({ month: aMonth('2027-01-01') }), aPastMonth()],
  undefined,
);

const someProps = (overrides: Partial<PastMonthsViewProps> = {}): PastMonthsViewProps => ({
  groupName: null,
  state: { status: ScreenStatus.READY, data: CONTENT },
  onClose: jest.fn(),
  onOpenTrips: jest.fn(),
  ...overrides,
});

describe('PastMonthsView', () => {
  it('lists the months under their year, which a screen reader jumps to', async () => {
    await render(<PastMonthsView {...someProps()} />);

    expect(screen.getByTestId('past_months.title')).toHaveTextContent(FR.pastMonths.title);
    expect(screen.getByTestId('past_months.year_2027')).toHaveProp('accessibilityRole', 'header');
    expect(screen.getByTestId('past_months.year_2026')).toHaveTextContent('2026');
    expect(screen.getByTestId('past_months.month_2027-01_item')).toBeTruthy();
    expect(screen.getByTestId('past_months.month_2026-11_item')).toBeTruthy();
  });

  it('opens the trips of the month they are asked for', async () => {
    const onOpenTrips = jest.fn();
    await render(<PastMonthsView {...someProps({ onOpenTrips })} />);

    await fireEvent.press(screen.getByTestId('past_months.month_2026-11_item'));
    await fireEvent.press(screen.getByTestId('past_months.month_2026-11.trips_button'));

    expect(onOpenTrips).toHaveBeenCalledTimes(1);
    expect(onOpenTrips).toHaveBeenCalledWith(aMonth('2026-11-01'));
  });

  it('unfolds a month in place without folding the others, then folds it again', async () => {
    await render(<PastMonthsView {...someProps()} />);

    await fireEvent.press(screen.getByTestId('past_months.month_2027-01_item'));
    await fireEvent.press(screen.getByTestId('past_months.month_2026-11_item'));
    expect(screen.getByTestId('past_months.month_2027-01.details')).toBeTruthy();
    expect(screen.getByTestId('past_months.month_2026-11.details')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('past_months.month_2027-01_item'));
    expect(screen.queryByTestId('past_months.month_2027-01.details')).toBeNull();
    expect(screen.getByTestId('past_months.month_2026-11.details')).toBeTruthy();
  });

  it('keeps the month being read unfolded when a refresh fails, then recovers', async () => {
    const failed: PastMonthsViewProps['state'] = {
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.OFFLINE },
      cache: { data: CONTENT, cachedAt: new Date('2027-02-03T08:00:00Z') },
      retry: jest.fn(),
    };
    const { rerender } = await render(<PastMonthsView {...someProps()} />);
    await fireEvent.press(screen.getByTestId('past_months.month_2026-11_item'));

    await rerender(<PastMonthsView {...someProps({ state: failed })} />);
    expect(screen.getByTestId('past_months.cache_banner')).toBeTruthy();
    expect(screen.getByTestId('past_months.month_2026-11.details')).toBeTruthy();

    await rerender(<PastMonthsView {...someProps()} />);
    expect(screen.getByTestId('past_months.month_2026-11.details')).toBeTruthy();
  });

  it('names the group only when it is given one', async () => {
    const { rerender } = await render(<PastMonthsView {...someProps()} />);
    expect(screen.queryByTestId('past_months.overline')).toBeNull();

    await rerender(<PastMonthsView {...someProps({ groupName: 'Les Lève-tôt' })} />);
    expect(screen.getByTestId('past_months.overline')).toHaveTextContent('Les Lève-tôt');
  });

  it('closes', async () => {
    const onClose = jest.fn();
    await render(<PastMonthsView {...someProps({ onClose })} />);

    await fireEvent.press(screen.getByTestId('past_months.close_button'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows placeholders while it loads', async () => {
    await render(<PastMonthsView {...someProps({ state: { status: ScreenStatus.LOADING } })} />);

    expect(screen.getByTestId('past_months.skeleton_first')).toBeTruthy();
  });

  it('says that no month has been closed yet', async () => {
    await render(<PastMonthsView {...someProps({ state: { status: ScreenStatus.EMPTY } })} />);

    expect(screen.getByTestId('past_months.empty')).toHaveTextContent(FR.pastMonths.empty);
  });

  it('tries again after an error', async () => {
    const retry = jest.fn();
    await render(
      <PastMonthsView
        {...someProps({
          state: {
            status: ScreenStatus.ERROR,
            error: { code: DomainErrorCode.UNEXPECTED },
            cache: null,
            retry,
          },
        })}
      />,
    );

    await fireEvent.press(screen.getByTestId('past_months.retry_button'));

    expect(retry).toHaveBeenCalledTimes(1);
  });
});
