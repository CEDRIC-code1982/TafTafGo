import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { GroupCreatedView } from '@/features/onboarding/screens/GroupCreatedScreen/GroupCreatedView';

type GroupCreatedViewProps = ComponentProps<typeof GroupCreatedView>;

const createProps = (props: Partial<GroupCreatedViewProps> = {}): GroupCreatedViewProps => ({
  content: {
    text: 'Partage ce code pour que tes collègues rejoignent « Les Lève-tôt ».',
    code: 'ABCD-2345',
    expiryLabel: 'Valable jusqu’au 30 décembre.',
  },
  onShare: jest.fn(),
  onContinue: jest.fn(),
  ...props,
});

describe('GroupCreatedView', () => {
  it('shows the code with its expiry, shares it and moves on', async () => {
    const props = createProps();
    await render(<GroupCreatedView {...props} />);

    await fireEvent.press(screen.getByTestId('group_created.share_button'));
    await fireEvent.press(screen.getByTestId('group_created.continue_button'));

    expect(screen.getByTestId('group_created.screen')).toHaveTextContent('« Les Lève-tôt »', {
      exact: false,
    });
    expect(screen.getByTestId('group_created.code')).toHaveTextContent('ABCD-2345');
    expect(screen.getByTestId('group_created.expiry')).toHaveTextContent(
      'Valable jusqu’au 30 décembre.',
    );
    expect(props.onShare).toHaveBeenCalled();
    expect(props.onContinue).toHaveBeenCalled();
  });

  it('has nothing to share once the group is dismissed', async () => {
    const props = createProps({ content: null });
    await render(<GroupCreatedView {...props} />);

    await fireEvent.press(screen.getByTestId('group_created.share_button'));

    expect(screen.queryByTestId('group_created.code')).toBeNull();
    expect(props.onShare).not.toHaveBeenCalled();
  });
});
