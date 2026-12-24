import { render, screen } from '@testing-library/react-native';

import { aMonthTrip } from '../../../../../../utils/settlementFixtures';
import { MonthTripRow } from '@/features/settlement/screens/MonthTripsScreen/components/MonthTripRow';
import type { MonthTripItem } from '@/features/settlement/screens/MonthTripsScreen/types';

const TRIP: MonthTripItem = {
  id: aMonthTrip('trip-1').tripId,
  weekday: 'jeu',
  dayNumber: '17',
  title: 'Voiture de Karim',
  details: '8,00 € ÷ 3',
  lateNote: null,
  amount: '−2,67 €',
  isOwedToMe: false,
  accessibilityLabel: 'jeudi 17 décembre, Voiture de Karim, 8,00 € ÷ 3, tu dois 2,67 €',
};

describe('MonthTripRow', () => {
  it('shows the car, how the price was shared and the amount', async () => {
    await render(<MonthTripRow scope="month_trips" trip={TRIP} />);

    expect(screen.getByTestId('month_trips.trip_trip-1.title')).toHaveTextContent(TRIP.title);
    expect(screen.getByTestId('month_trips.trip_trip-1.details')).toHaveTextContent(TRIP.details);
    expect(screen.getByTestId('month_trips.trip_trip-1.amount')).toHaveTextContent(TRIP.amount);
    expect(screen.queryByTestId('month_trips.trip_trip-1.late_note')).toBeNull();
  });

  it('is read as one sentence by a screen reader', async () => {
    await render(<MonthTripRow scope="month_trips" trip={TRIP} />);

    expect(screen.getByTestId('month_trips.trip_trip-1')).toHaveProp(
      'accessibilityLabel',
      TRIP.accessibilityLabel,
    );
  });

  it('tells that a trip comes from an earlier month', async () => {
    const trip = { ...TRIP, lateNote: 'Trajet de novembre' };
    await render(<MonthTripRow isFirst scope="month_trips" trip={trip} />);

    expect(screen.getByTestId('month_trips.trip_trip-1.late_note')).toHaveTextContent(
      trip.lateNote,
    );
  });

  it('sets apart an amount owed to the user', async () => {
    const { rerender } = await render(<MonthTripRow scope="month_trips" trip={TRIP} />);
    const { style } = screen.getByTestId('month_trips.trip_trip-1.amount').props;

    await rerender(<MonthTripRow scope="month_trips" trip={{ ...TRIP, isOwedToMe: true }} />);

    expect(screen.getByTestId('month_trips.trip_trip-1.amount').props.style).not.toEqual(style);
  });
});
