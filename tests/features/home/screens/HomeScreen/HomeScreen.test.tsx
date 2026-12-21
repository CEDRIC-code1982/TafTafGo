import { render, screen } from '@testing-library/react-native';
import { ok } from 'neverthrow';

import { aLocalDate, createFakeServices, createStateWrapper } from '../../../../utils/fakeServices';
import { HomeScreen } from '@/features/home/screens/HomeScreen';

describe('HomeScreen', () => {
  it('wires its ViewModel to its view: the day of the clock port shows up', async () => {
    const services = createFakeServices({ today: () => ok(aLocalDate('2026-12-18')) });
    const StateWrapper = createStateWrapper(services);

    await render(
      <StateWrapper>
        <HomeScreen />
      </StateWrapper>,
    );

    expect(await screen.findByTestId('home.day_label')).toHaveTextContent('Vendredi 18 décembre');
  });
});
