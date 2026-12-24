import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { BEFORE_DEPARTURE } from '../../../../utils/deviceTime';
import { aLocalDate } from '../../../../utils/fakeServices';
import { aTripOverview } from '../../../../utils/tripFixtures';
import { DayView } from '@/features/week/screens/DayScreen/DayView';
import { toDayContent } from '@/features/week/screens/DayScreen/helper';
import type { DayContent } from '@/features/week/screens/DayScreen/types';
import { ScreenStatus } from '@/types/screenState';
import { DayStatus } from '@taftafgo/domain/types';

type Props = ComponentProps<typeof DayView>;

const DATE = aLocalDate('2026-12-18');
const EMPTY_DAY: DayContent = {
  selectedStatus: DayStatus.PASSENGER,
  lockedNote: null,
  sections: [],
  canPropose: true,
};

const aViewModel = (content: Partial<DayContent> = {}, overrides: Partial<Props> = {}): Props => ({
  dayLabel: 'Vendredi 18 décembre',
  state: { status: ScreenStatus.READY, data: { ...EMPTY_DAY, ...content } },
  actionError: null,
  isSavingStatus: false,
  pendingTripId: null,
  onSelectStatus: jest.fn(),
  onJoin: jest.fn(),
  onLeave: jest.fn(),
  onValidate: jest.fn(),
  onClose: jest.fn(),
  onEdit: jest.fn(),
  onPropose: jest.fn(),
  ...overrides,
});

describe('DayView', () => {
  it('shows a skeleton while the day loads', async () => {
    await render(<DayView {...aViewModel({}, { state: { status: ScreenStatus.LOADING } })} />);

    expect(screen.getByTestId('day.skeleton')).toBeTruthy();
    expect(screen.queryByTestId('day.driver_button')).toBeNull();
  });

  it('gives the choice picked', async () => {
    const onSelectStatus = jest.fn();
    await render(<DayView {...aViewModel({}, { onSelectStatus })} />);

    expect(screen.getByTestId('day.passenger_button')).toBeChecked();
    await fireEvent.press(screen.getByTestId('day.remote_button'));

    expect(onSelectStatus).toHaveBeenCalledWith(DayStatus.REMOTE);
  });

  it.each([
    ['a choice is being saved', { isSavingStatus: true }],
    ['a seat is being taken', { pendingTripId: 'trip-1' }],
  ])('locks the choices while %s', async (_case, overrides) => {
    await render(<DayView {...aViewModel({}, overrides)} />);

    expect(screen.getByTestId('day.remote_button')).toBeDisabled();
  });

  it('replaces the choices with a note once a trip settles the day', async () => {
    await render(
      <DayView {...aViewModel({ lockedNote: 'Tu conduis ce jour-là.', canPropose: false })} />,
    );

    expect(screen.getByTestId('day.locked_note')).toHaveTextContent('Tu conduis ce jour-là.');
    expect(screen.queryByTestId('day.driver_button')).toBeNull();
    expect(screen.queryByTestId('day.propose_button')).toBeNull();
  });

  it('says so when nobody drives, and offers to propose a trip', async () => {
    const onPropose = jest.fn();
    await render(<DayView {...aViewModel({}, { onPropose })} />);

    expect(screen.getByTestId('day.empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('day.propose_button'));

    expect(onPropose).toHaveBeenCalledTimes(1);
  });

  it('shows the cars of the day', async () => {
    const content = toDayContent(
      DATE,
      { trips: [aTripOverview()], dayPlans: [] },
      DATE,
      BEFORE_DEPARTURE,
    );
    await render(<DayView {...aViewModel(content)} />);

    expect(screen.getByTestId('day.trip_trip-1')).toBeTruthy();
    expect(screen.queryByTestId('day.empty')).toBeNull();
  });

  it('shows why an action was refused', async () => {
    await render(<DayView {...aViewModel({}, { actionError: 'Ce trajet est complet.' })} />);

    expect(screen.getByTestId('day.action_error_banner')).toHaveTextContent(
      'Ce trajet est complet.',
    );
  });

  it('closes', async () => {
    const onClose = jest.fn();
    await render(<DayView {...aViewModel({}, { onClose })} />);

    await fireEvent.press(screen.getByTestId('day.close_button'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
