import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { AttendanceCard } from '@/features/today/screens/ValidateTripScreen/components/AttendanceCard';
import { FR } from '@/locales';

type AttendanceCardProps = ComponentProps<typeof AttendanceCard>;

const CLAIRE = {
  id: 'claire',
  name: 'Claire',
  initial: 'C',
  isAboard: true,
  note: null,
  isDisabled: false,
};
const PAUL = {
  id: 'paul',
  name: 'Paul',
  initial: 'P',
  isAboard: false,
  note: FR.validateTrip.absent,
  isDisabled: false,
};

const aCard = (overrides: Partial<AttendanceCardProps> = {}): AttendanceCardProps => ({
  title: FR.validateTrip.registered,
  driverInitial: 'S',
  attendees: [CLAIRE, PAUL],
  scope: 'validate_trip',
  onToggle: jest.fn(),
  ...overrides,
});

describe('AttendanceCard', () => {
  it('ticks the people aboard, and tells what the absent ones pay', async () => {
    await render(<AttendanceCard {...aCard()} />);

    expect(screen.getByTestId('validate_trip.section_title')).toHaveTextContent(
      FR.validateTrip.registered,
    );
    expect(screen.getByTestId('validate_trip.passenger_claire')).toBeChecked();
    expect(screen.getByTestId('validate_trip.passenger_paul')).not.toBeChecked();
    expect(screen.getByTestId('validate_trip.passenger_paul')).toHaveTextContent(
      new RegExp(FR.validateTrip.absent),
    );
    expect(screen.queryByTestId('validate_trip.nobody_note')).toBeNull();
  });

  it('reads the name and the note of a passenger out loud', async () => {
    await render(<AttendanceCard {...aCard()} />);

    expect(screen.getByTestId('validate_trip.passenger_claire')).toHaveProp(
      'accessibilityLabel',
      'Claire',
    );
    expect(screen.getByTestId('validate_trip.passenger_paul')).toHaveProp(
      'accessibilityLabel',
      `Paul, ${FR.validateTrip.absent}`,
    );
  });

  it('tells who was tapped', async () => {
    const props = aCard();
    await render(<AttendanceCard {...props} />);

    await fireEvent.press(screen.getByTestId('validate_trip.passenger_paul'));

    expect(props.onToggle).toHaveBeenCalledWith('paul');
  });

  it('blocks a person without a seat left, and only them', async () => {
    const props = aCard({ attendees: [CLAIRE, { ...PAUL, isDisabled: true }] });
    await render(<AttendanceCard {...props} />);

    await fireEvent.press(screen.getByTestId('validate_trip.passenger_paul'));

    expect(screen.getByTestId('validate_trip.passenger_paul')).toBeDisabled();
    expect(screen.getByTestId('validate_trip.passenger_claire')).toBeEnabled();
    expect(props.onToggle).not.toHaveBeenCalled();
  });

  it('blocks everyone while the list is being sent', async () => {
    await render(<AttendanceCard {...aCard({ isDisabled: true })} />);

    expect(screen.getByTestId('validate_trip.passenger_claire')).toBeDisabled();
    expect(screen.getByTestId('validate_trip.passenger_paul')).toBeDisabled();
  });

  it('says so when nobody had a seat', async () => {
    await render(<AttendanceCard {...aCard({ attendees: [] })} />);

    expect(screen.getByTestId('validate_trip.nobody_note')).toHaveTextContent(
      FR.validateTrip.nobodyRegistered,
    );
  });
});
