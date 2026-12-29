import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { isValidElement, type ComponentProps } from 'react';
import type { RefreshControlProps } from 'react-native';

import { aClosedMonth, aTransfer, anOpenMonth } from '../../../../utils/settlementFixtures';
import { BalancesView } from '@/features/settlement/screens/BalancesScreen/BalancesView';
import { toBalancesContent } from '@/features/settlement/screens/BalancesScreen/helper';
import { PaymentAction } from '@/state';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

type BalancesViewProps = ComponentProps<typeof BalancesView>;

const CONTENT = toBalancesContent(
  [anOpenMonth()],
  [aClosedMonth({ transfers: [aTransfer('transfer-1')] })],
  null,
  undefined,
);

const aViewModel = (overrides: Partial<BalancesViewProps> = {}): BalancesViewProps => ({
  groups: [],
  state: { status: ScreenStatus.READY, data: CONTENT },
  isRefreshing: false,
  pastMonthsGroupId: null,
  onRefresh: jest.fn(),
  onSelectGroup: jest.fn(),
  onAnswer: jest.fn(),
  onOpenPastMonths: jest.fn(),
  onOpenTrips: jest.fn(),
  ...overrides,
});

describe('BalancesView', () => {
  it('opens the past months of the group on screen', async () => {
    const onOpenPastMonths = jest.fn();
    const { groupId } = aClosedMonth();
    await render(
      <BalancesView {...aViewModel({ onOpenPastMonths, pastMonthsGroupId: groupId })} />,
    );

    await fireEvent.press(screen.getByTestId('balances.past_months_button'));

    expect(onOpenPastMonths).toHaveBeenCalledTimes(1);
    expect(onOpenPastMonths).toHaveBeenCalledWith(groupId);
  });

  it('has no past months to offer when they are all on screen', async () => {
    await render(<BalancesView {...aViewModel()} />);

    expect(screen.queryByTestId('balances.past_months_button')).toBeNull();
  });

  it('tells which month the user wants the trips of', async () => {
    const onOpenTrips = jest.fn();
    await render(<BalancesView {...aViewModel({ onOpenTrips })} />);

    await fireEvent.press(screen.getByTestId('balances.month_2026-12.trips_button'));
    await fireEvent.press(screen.getByTestId('balances.closed_month_2026-11.trips_button'));

    expect(onOpenTrips.mock.calls).toEqual([
      [anOpenMonth().groupId, anOpenMonth().month],
      [aClosedMonth().groupId, aClosedMonth().month],
    ]);
  });

  it('shows placeholders while the balances load', async () => {
    await render(<BalancesView {...aViewModel({ state: { status: ScreenStatus.LOADING } })} />);

    expect(screen.getByTestId('balances.screen')).toBeTruthy();
    expect(screen.getByTestId('balances.skeleton_month')).toBeTruthy();
    expect(screen.getByTestId('balances.skeleton_first_transfer')).toBeTruthy();
    expect(screen.queryByTestId('balances.list')).toBeNull();
  });

  it('shows the open month, then the transfers of the closed one', async () => {
    await render(<BalancesView {...aViewModel()} />);

    expect(screen.getByTestId('balances.month_2026-12')).toBeTruthy();
    expect(screen.getByTestId('balances.closed_month_2026-11')).toBeTruthy();
    expect(screen.getByTestId('balances.transfer_transfer-1')).toBeTruthy();
  });

  it('lets the user try again when nothing could be loaded', async () => {
    const retry = jest.fn();
    const state: BalancesViewProps['state'] = {
      status: ScreenStatus.ERROR,
      error: { code: DomainErrorCode.UNEXPECTED },
      cache: null,
      retry,
    };
    await render(<BalancesView {...aViewModel({ state })} />);

    await fireEvent.press(screen.getByTestId('balances.retry_button'));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('gives the transfer along with the answer', async () => {
    const viewModel = aViewModel();
    await render(<BalancesView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('balances.transfer_transfer-1.declare_button'));

    expect(viewModel.onAnswer).toHaveBeenCalledWith(
      CONTENT.closedMonths[0]?.transfers[0],
      PaymentAction.DECLARE,
    );
  });

  it('switches to another group', async () => {
    const viewModel = aViewModel({
      groups: [
        { id: 'group-1', name: 'Les Lève-tôt', isSelected: true },
        { id: 'group-2', name: 'Les Couche-tard', isSelected: false },
      ],
    });
    await render(<BalancesView {...viewModel} />);

    await fireEvent.press(screen.getByTestId('balances.group_group-2'));

    expect(viewModel.onSelectGroup).toHaveBeenCalledWith('group-2');
  });

  it('loads the balances again when pulled down', async () => {
    const viewModel = aViewModel();
    await render(<BalancesView {...viewModel} />);
    const { refreshControl } = screen.getByTestId('balances.scroll').props;

    await act(async () => {
      if (isValidElement<RefreshControlProps>(refreshControl)) {
        refreshControl.props.onRefresh?.();
      }
    });

    expect(viewModel.onRefresh).toHaveBeenCalledTimes(1);
  });
});
