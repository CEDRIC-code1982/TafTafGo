import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { aMonthTrips } from '../../../../utils/settlementFixtures';
import { toMonthTripsContent } from '@/features/settlement/screens/MonthTripsScreen/helper';
import { MonthTripsView } from '@/features/settlement/screens/MonthTripsScreen/MonthTripsView';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode } from '@taftafgo/domain/types';

type MonthTripsViewProps = ComponentProps<typeof MonthTripsView>;

const aViewModel = (overrides: Partial<MonthTripsViewProps> = {}): MonthTripsViewProps => ({
  title: 'Trajets de décembre',
  state: { status: ScreenStatus.READY, data: toMonthTripsContent(aMonthTrips(), undefined) },
  onClose: jest.fn(),
  ...overrides,
});

describe('MonthTripsView', () => {
  it('shows placeholders while the trips load', async () => {
    await render(<MonthTripsView {...aViewModel({ state: { status: ScreenStatus.LOADING } })} />);

    expect(screen.getByTestId('month_trips.screen')).toBeTruthy();
    expect(screen.getByTestId('month_trips.skeleton_summary')).toBeTruthy();
    expect(screen.getByTestId('month_trips.skeleton_trips')).toBeTruthy();
    expect(screen.queryByTestId('month_trips.list')).toBeNull();
  });

  it('shows the totals, then each trip', async () => {
    await render(<MonthTripsView {...aViewModel()} />);

    expect(screen.getByTestId('month_trips.summary')).toBeTruthy();
    expect(screen.getByTestId('month_trips.trip_trip-2')).toBeTruthy();
    expect(screen.getByTestId('month_trips.trip_trip-1')).toBeTruthy();
  });

  it('explains the share of the driver only to someone who drove', async () => {
    const { rerender } = await render(<MonthTripsView {...aViewModel()} />);
    expect(screen.queryByTestId('month_trips.driver_note')).toBeNull();

    const data = toMonthTripsContent(aMonthTrips({ driverTripCount: 1 }), undefined);
    await rerender(
      <MonthTripsView {...aViewModel({ state: { status: ScreenStatus.READY, data } })} />,
    );

    expect(screen.getByTestId('month_trips.driver_note')).toBeTruthy();
  });

  it('says that the month has no trip', async () => {
    await render(<MonthTripsView {...aViewModel({ state: { status: ScreenStatus.EMPTY } })} />);

    expect(screen.getByTestId('month_trips.empty')).toBeTruthy();
    expect(screen.queryByTestId('month_trips.list')).toBeNull();
  });

  it('offers to try again after a failure', async () => {
    const retry = jest.fn();
    const error = { code: DomainErrorCode.OFFLINE };
    await render(
      <MonthTripsView
        {...aViewModel({ state: { status: ScreenStatus.ERROR, error, cache: null, retry } })}
      />,
    );

    await fireEvent.press(screen.getByTestId('month_trips.retry_button'));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('closes, even while the trips load', async () => {
    const onClose = jest.fn();
    const state = { status: ScreenStatus.LOADING };
    await render(<MonthTripsView {...aViewModel({ state, onClose })} />);

    await fireEvent.press(screen.getByTestId('month_trips.close_button'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
