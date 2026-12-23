import { fireEvent, render, screen } from '@testing-library/react-native';

import { WeekPicker, type WeekOption } from '@/components/WeekPicker';
import { WorkWeekId } from '@taftafgo/domain/types';

const WEEKS: WeekOption[] = [
  { id: WorkWeekId.CURRENT, label: 'Cette semaine', isSelected: true },
  { id: WorkWeekId.NEXT, label: 'Semaine prochaine', isSelected: false },
];

describe('WeekPicker', () => {
  it('shows which week is selected, and gives the one touched', async () => {
    const onSelect = jest.fn();
    await render(<WeekPicker onSelect={onSelect} scope="week" weeks={WEEKS} />);

    expect(screen.getByTestId('week.week_current')).toBeChecked();
    expect(screen.getByTestId('week.week_next')).not.toBeChecked();

    await fireEvent.press(screen.getByTestId('week.week_next'));

    expect(onSelect).toHaveBeenCalledWith(WorkWeekId.NEXT);
  });

  it('gives nothing while disabled', async () => {
    const onSelect = jest.fn();
    await render(<WeekPicker isDisabled onSelect={onSelect} scope="week" weeks={WEEKS} />);

    await fireEvent.press(screen.getByTestId('week.week_next'));

    expect(onSelect).not.toHaveBeenCalled();
  });
});
