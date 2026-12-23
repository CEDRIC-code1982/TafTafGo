import { fireEvent, render, screen } from '@testing-library/react-native';

import { GroupPicker } from '@/components/GroupPicker';

const GROUPS = [
  { id: 'group-1', name: 'Les Lève-tôt', isSelected: true },
  { id: 'group-2', name: 'Les Couche-tard', isSelected: false },
];

describe('GroupPicker', () => {
  it('marks the selected group and hands over the one the user picks', async () => {
    const onSelect = jest.fn();
    await render(<GroupPicker groups={GROUPS} onSelect={onSelect} scope="group" />);

    expect(screen.getByTestId('group.group_group-1')).toBeChecked();
    expect(screen.getByTestId('group.group_group-2')).not.toBeChecked();
    await fireEvent.press(screen.getByTestId('group.group_group-2'));

    expect(onSelect).toHaveBeenCalledWith('group-2');
  });

  it('shows its legend only when given one', async () => {
    const { rerender } = await render(
      <GroupPicker
        groups={GROUPS}
        legend="Pour quel groupe ?"
        onSelect={jest.fn()}
        scope="group"
      />,
    );
    expect(screen.getByText('Pour quel groupe ?')).toBeTruthy();

    await rerender(<GroupPicker groups={GROUPS} onSelect={jest.fn()} scope="group" />);

    expect(screen.queryByText('Pour quel groupe ?')).toBeNull();
  });

  it('ignores a press while disabled', async () => {
    const onSelect = jest.fn();
    await render(<GroupPicker groups={GROUPS} isDisabled onSelect={onSelect} scope="group" />);

    await fireEvent.press(screen.getByTestId('group.group_group-2'));

    expect(onSelect).not.toHaveBeenCalled();
  });
});
