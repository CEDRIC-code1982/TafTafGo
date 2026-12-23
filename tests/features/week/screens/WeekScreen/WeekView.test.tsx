import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { aLocalDate } from '../../../../utils/fakeServices';
import type { DayRowItem } from '@/features/week/screens/WeekScreen/types';
import { WeekView } from '@/features/week/screens/WeekScreen/WeekView';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, WorkWeekId } from '@taftafgo/domain/types';

type Props = ComponentProps<typeof WeekView>;

const DAY: DayRowItem = {
  date: aLocalDate('2026-12-18'),
  weekday: 'ven.',
  dayNumber: '18',
  accessibilityLabel: 'Vendredi 18 décembre, À préciser',
  isToday: true,
  isPast: false,
  title: 'À préciser',
  detail: null,
  chip: null,
  action: null,
};

const aViewModel = (overrides: Partial<Props> = {}): Props => ({
  rangeLabel: 'Du 14 au 18 décembre',
  weeks: [
    { id: WorkWeekId.CURRENT, label: 'Cette semaine', isSelected: true },
    { id: WorkWeekId.NEXT, label: 'Semaine prochaine', isSelected: false },
  ],
  state: { status: ScreenStatus.READY, data: [DAY] },
  typicalWeekLabel: 'Modifier ma semaine type',
  isRefreshing: false,
  onRefresh: jest.fn(),
  onSelectWeek: jest.fn(),
  onOpenDay: jest.fn(),
  onPropose: jest.fn(),
  onOpenTypicalWeek: jest.fn(),
  ...overrides,
});

describe('WeekView', () => {
  it('shows five skeletons while the week loads', async () => {
    await render(
      <WeekView {...aViewModel({ rangeLabel: null, state: { status: ScreenStatus.LOADING } })} />,
    );

    expect(screen.getByTestId('week.skeleton_first')).toBeTruthy();
    expect(screen.getByTestId('week.skeleton_fifth')).toBeTruthy();
    expect(screen.queryByTestId('week.range')).toBeNull();
    expect(screen.queryByTestId('week.list')).toBeNull();
  });

  it('shows the days, and opens the one pressed', async () => {
    const onOpenDay = jest.fn();
    await render(<WeekView {...aViewModel({ onOpenDay })} />);

    expect(screen.getByTestId('week.range')).toHaveTextContent('Du 14 au 18 décembre');
    await fireEvent.press(screen.getByTestId('week.day_2026-12-18'));

    expect(onOpenDay).toHaveBeenCalledWith('2026-12-18');
  });

  it('switches to the next week', async () => {
    const onSelectWeek = jest.fn();
    await render(<WeekView {...aViewModel({ onSelectWeek })} />);

    await fireEvent.press(screen.getByTestId('week.week_next'));

    expect(onSelectWeek).toHaveBeenCalledWith(WorkWeekId.NEXT);
  });

  it('opens the typical week', async () => {
    const onOpenTypicalWeek = jest.fn();
    await render(<WeekView {...aViewModel({ onOpenTypicalWeek })} />);

    await fireEvent.press(screen.getByTestId('week.typical_week_button'));

    expect(onOpenTypicalWeek).toHaveBeenCalledTimes(1);
  });

  it('offers to try again when the week cannot load', async () => {
    const retry = jest.fn();
    await render(
      <WeekView
        {...aViewModel({
          state: {
            status: ScreenStatus.ERROR,
            error: { code: DomainErrorCode.UNEXPECTED },
            cache: null,
            retry,
          },
        })}
      />,
    );

    await fireEvent.press(screen.getByTestId('week.retry_button'));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('keeps the last known days without a network', async () => {
    await render(
      <WeekView
        {...aViewModel({
          state: {
            status: ScreenStatus.ERROR,
            error: { code: DomainErrorCode.OFFLINE },
            cache: { data: [DAY], cachedAt: new Date('2026-12-18T07:00:00Z') },
            retry: jest.fn(),
          },
        })}
      />,
    );

    expect(screen.getByTestId('week.cache_banner')).toBeTruthy();
    expect(screen.getByTestId('week.day_2026-12-18')).toBeTruthy();
  });

  it('refreshes when pulled down', async () => {
    const onRefresh = jest.fn();
    await render(<WeekView {...aViewModel({ onRefresh })} />);

    const { refreshControl } = screen.getByTestId('week.scroll').props;
    refreshControl.props.onRefresh();

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
