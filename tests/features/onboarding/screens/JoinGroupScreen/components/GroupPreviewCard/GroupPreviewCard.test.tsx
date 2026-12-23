import { fireEvent, render, screen } from '@testing-library/react-native';

import { GroupPreviewCard } from '@/features/onboarding/screens/JoinGroupScreen/components/GroupPreviewCard';

const PREVIEW = {
  name: 'Covoit’ du bureau',
  initials: ['L', 'M'],
  membersLabel: 'Léa, Marc et 1 autre',
};

describe('GroupPreviewCard', () => {
  it('shows the group and joins it', async () => {
    const onJoin = jest.fn();
    await render(
      <GroupPreviewCard isJoining={false} onJoin={onJoin} preview={PREVIEW} scope="join_group" />,
    );

    await fireEvent.press(screen.getByTestId('join_group.join_button'));

    expect(screen.getByTestId('join_group.group_name')).toHaveTextContent('Covoit’ du bureau');
    expect(screen.getByTestId('join_group.preview')).toHaveTextContent('Léa, Marc et 1 autre', {
      exact: false,
    });
    expect(screen.queryByTestId('join_group.join_error')).toBeNull();
    expect(onJoin).toHaveBeenCalled();
  });

  it('shows why joining failed', async () => {
    await render(
      <GroupPreviewCard
        error="Tu fais déjà partie de ce groupe."
        isJoining={false}
        onJoin={jest.fn()}
        preview={PREVIEW}
        scope="join_group"
      />,
    );

    expect(screen.getByTestId('join_group.join_error')).toHaveTextContent(
      'Tu fais déjà partie de ce groupe.',
    );
  });
});
