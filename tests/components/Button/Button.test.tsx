import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button, ButtonVariant } from '@/components/Button';

describe('Button', () => {
  it('shows its label and acts on a press', async () => {
    const onPress = jest.fn();
    await render(<Button label="Monter" onPress={onPress} testID="trip.join_button" />);

    await fireEvent.press(screen.getByTestId('trip.join_button'));

    expect(screen.getByTestId('trip.join_button')).toHaveTextContent('Monter');
    expect(onPress).toHaveBeenCalled();
  });

  it.each(Object.values(ButtonVariant))('renders the %p variant', async (variant) => {
    await render(
      <Button label="Action" onPress={jest.fn()} testID="sample.button" variant={variant} />,
    );

    expect(screen.getByTestId('sample.button')).toHaveTextContent('Action');
  });

  it('ignores presses while disabled', async () => {
    const onPress = jest.fn();
    await render(<Button isDisabled label="Monter" onPress={onPress} testID="trip.join_button" />);

    await fireEvent.press(screen.getByTestId('trip.join_button'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('trip.join_button')).toBeDisabled();
  });

  it('shows a spinner in place of its label while loading, and ignores presses', async () => {
    const onPress = jest.fn();
    await render(<Button isLoading label="Monter" onPress={onPress} testID="trip.join_button" />);

    await fireEvent.press(screen.getByTestId('trip.join_button'));

    expect(screen.getByTestId('trip.join_button.spinner')).toBeTruthy();
    expect(screen.queryByText('Monter')).toBeNull();
    expect(onPress).not.toHaveBeenCalled();
  });
});
