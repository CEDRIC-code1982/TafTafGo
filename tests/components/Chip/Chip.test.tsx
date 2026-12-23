import { render, screen } from '@testing-library/react-native';

import { Chip, ChipVariant } from '@/components/Chip';

describe('Chip', () => {
  it.each(Object.values(ChipVariant))('shows its label in the %p variant', async (variant) => {
    await render(<Chip label="Ta voiture" testID="today.chip" variant={variant} />);

    expect(screen.getByTestId('today.chip')).toHaveTextContent('Ta voiture');
  });
});
