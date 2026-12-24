import { render, screen } from '@testing-library/react-native';

import { GroupDepartureCard } from '@/features/account/screens/DeleteAccountScreen/components/GroupDepartureCard';

describe('GroupDepartureCard', () => {
  it('lists what the deletion does in the group', async () => {
    const group = {
      id: 'group-1',
      name: 'Bureau',
      lines: [
        { id: 'past_trips', text: 'Un trajet passé' },
        { id: 'owed', text: 'Un remboursement' },
      ],
    };

    await render(<GroupDepartureCard group={group} scope="delete_account" />);

    expect(screen.getByTestId('delete_account.group_group-1')).toHaveTextContent(/Bureau/);
    expect(screen.getByTestId('delete_account.group_group-1.past_trips')).toHaveTextContent(
      /Un trajet passé/,
    );
    expect(screen.getByTestId('delete_account.group_group-1.owed')).toHaveTextContent(
      /Un remboursement/,
    );
  });
});
