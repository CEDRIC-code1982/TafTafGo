import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { AFTER_DEPARTURE, BEFORE_DEPARTURE } from '../../../../../../utils/deviceTime';
import { aParticipant, aTripOverview } from '../../../../../../utils/tripFixtures';
import { TodaySection } from '@/features/today/screens/TodayScreen/components/TodaySection';
import { toTodayContent } from '@/features/today/screens/TodayScreen/helper';
import { toTripId, type TripOverview } from '@taftafgo/domain/types';

type TodaySectionProps = ComponentProps<typeof TodaySection>;

const LEA_TRIP = aTripOverview();
const PAUL_TRIP = aTripOverview({
  id: toTripId('trip-2')._unsafeUnwrap(),
  driver: aParticipant('paul', 'Paul'),
  passengers: [aParticipant('me', 'Sam', true)],
  isMeAboard: true,
});
const MY_TRIP = aTripOverview({ driver: aParticipant('me', 'Sam', true), isMeAboard: true });

const aSection = (
  trips: TripOverview[],
  currentTime: number,
  overrides: Partial<TodaySectionProps> = {},
): TodaySectionProps => ({
  scope: 'today',
  section: {
    id: 'group-1',
    title: 'Les Lève-tôt',
    trips: toTodayContent(trips, currentTime).sections.flatMap((section) => section.trips),
  },
  pendingTripId: null,
  onJoin: jest.fn(),
  onLeave: jest.fn(),
  onEdit: jest.fn(),
  onValidate: jest.fn(),
  ...overrides,
});

describe('TodaySection', () => {
  it('lists its cars under its title', async () => {
    await render(<TodaySection {...aSection([LEA_TRIP, PAUL_TRIP], BEFORE_DEPARTURE)} />);

    expect(screen.getByTestId('today.section_group-1')).toHaveTextContent(/Les Lève-tôt/);
    expect(screen.getByTestId('today.trip_trip-1')).toBeTruthy();
    expect(screen.getByTestId('today.trip_trip-2')).toBeTruthy();
  });

  it('does without a title', async () => {
    const section = { id: 'group-1', title: null, trips: [] };
    await render(<TodaySection {...aSection([], BEFORE_DEPARTURE, { section })} />);

    expect(screen.getByTestId('today.section_group-1')).toHaveTextContent('');
  });

  it('tells which car is joined and which one is left', async () => {
    const props = aSection([LEA_TRIP, PAUL_TRIP], BEFORE_DEPARTURE);
    await render(<TodaySection {...props} />);

    await fireEvent.press(screen.getByTestId('today.trip_trip-1.join_button'));
    await fireEvent.press(screen.getByTestId('today.trip_trip-2.leave_button'));

    expect(props.onJoin).toHaveBeenCalledWith('trip-1');
    expect(props.onLeave).toHaveBeenCalledWith('trip-2');
  });

  it('tells which car its driver edits', async () => {
    const props = aSection([MY_TRIP], BEFORE_DEPARTURE);
    await render(<TodaySection {...props} />);

    await fireEvent.press(screen.getByTestId('today.trip_trip-1.edit_button'));

    expect(props.onEdit).toHaveBeenCalledWith('trip-1');
  });

  it('tells which car its driver validates once it has left', async () => {
    const props = aSection([MY_TRIP], AFTER_DEPARTURE);
    await render(<TodaySection {...props} />);

    await fireEvent.press(screen.getByTestId('today.trip_trip-1.validate_button'));

    expect(props.onValidate).toHaveBeenCalledWith('trip-1');
  });

  it('shows a change under way on its own car only', async () => {
    const trips = [LEA_TRIP, aTripOverview({ id: PAUL_TRIP.id })];
    await render(
      <TodaySection {...aSection(trips, BEFORE_DEPARTURE, { pendingTripId: 'trip-1' })} />,
    );

    expect(screen.getByTestId('today.trip_trip-1.join_button.spinner')).toBeTruthy();
    expect(screen.queryByTestId('today.trip_trip-2.join_button.spinner')).toBeNull();
  });
});
