import { render, screen } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../utils/fakeServices';
import { aTripOverview } from '../../../../utils/tripFixtures';
import { TodayScreen } from '@/features/today/screens/TodayScreen';

describe('TodayScreen', () => {
  it('wires its ViewModel to its view: the cars of the day show up', async () => {
    const { tripService, wrapper } = createAccountStateWrapper();
    tripService.listTrips.mockReturnValue(okAsync([aTripOverview()]));

    await render(<TodayScreen />, { wrapper });

    expect(await screen.findByTestId('today.trip_trip-1.title')).toHaveTextContent('Léa conduit');
    expect(screen.getByTestId('today.day_label')).toHaveTextContent('Vendredi 18 décembre');
  });
});
