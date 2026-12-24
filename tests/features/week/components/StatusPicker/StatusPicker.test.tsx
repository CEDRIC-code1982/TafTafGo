import { fireEvent, render, screen } from '@testing-library/react-native';

import { StatusPicker } from '@/features/week/components/StatusPicker';
import { DayStatus } from '@taftafgo/domain/types';

describe('StatusPicker', () => {
  it.each([
    ['remote', DayStatus.REMOTE],
    ['passenger', DayStatus.PASSENGER],
    ['driver', DayStatus.DRIVER],
  ])('gives the %s choice', async (name, status) => {
    const onSelect = jest.fn();
    await render(
      <StatusPicker
        accessibilityLabel="Lundi"
        onSelect={onSelect}
        scope="day"
        selectedStatus={null}
      />,
    );

    await fireEvent.press(screen.getByTestId(`day.${name}_button`));

    expect(onSelect).toHaveBeenCalledWith(status);
  });

  it('checks the current choice only', async () => {
    await render(
      <StatusPicker
        accessibilityLabel="Lundi"
        onSelect={jest.fn()}
        scope="day"
        selectedStatus={DayStatus.DRIVER}
      />,
    );

    expect(screen.getByTestId('day.driver_button')).toBeChecked();
    expect(screen.getByTestId('day.remote_button')).not.toBeChecked();
    expect(screen.getByTestId('day.passenger_button')).not.toBeChecked();
  });

  it('ignores a press while disabled', async () => {
    const onSelect = jest.fn();
    await render(
      <StatusPicker
        accessibilityLabel="Lundi"
        isDisabled
        onSelect={onSelect}
        scope="day"
        selectedStatus={null}
      />,
    );

    await fireEvent.press(screen.getByTestId('day.driver_button'));

    expect(screen.getByTestId('day.driver_button')).toBeDisabled();
    expect(onSelect).not.toHaveBeenCalled();
  });
});
