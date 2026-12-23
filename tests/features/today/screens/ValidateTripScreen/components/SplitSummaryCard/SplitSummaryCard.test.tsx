import { render, screen } from '@testing-library/react-native';

import { SplitSummaryCard } from '@/features/today/screens/ValidateTripScreen/components/SplitSummaryCard';

describe('SplitSummaryCard', () => {
  it('shows the split, then who owes what', async () => {
    const split = { text: '8 ÷ 2 = ', emphasis: '4 chacun', explanation: 'Claire te doit 4.' };
    await render(<SplitSummaryCard split={split} testID="validate_trip.split" />);

    expect(screen.getByTestId('validate_trip.split')).toHaveTextContent(
      '8 ÷ 2 = 4 chacunClaire te doit 4.',
    );
  });

  it('does without a share when nobody owes anything', async () => {
    const split = { text: '8 le trajet', explanation: 'Personne ne te doit rien.' };
    await render(<SplitSummaryCard split={split} testID="validate_trip.split" />);

    expect(screen.getByTestId('validate_trip.split')).toHaveTextContent(
      '8 le trajetPersonne ne te doit rien.',
    );
  });
});
