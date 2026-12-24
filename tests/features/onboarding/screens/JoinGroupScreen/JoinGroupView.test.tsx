import { fireEvent, render, screen } from '@testing-library/react-native';

import { JoinGroupView } from '@/features/onboarding/screens/JoinGroupScreen/JoinGroupView';
import type { JoinGroupViewModel } from '@/features/onboarding/screens/JoinGroupScreen/types';
import { FR } from '@/locales';

interface JoinGroupViewProps extends JoinGroupViewModel {
  onCreateGroup: () => void;
  onClose?: () => void;
  onOpenAccount?: () => void;
}

const PREVIEW = {
  name: 'Covoit’ du bureau',
  initials: ['L', 'M'],
  membersLabel: 'Léa, Marc',
};

const createProps = (props: Partial<JoinGroupViewProps> = {}): JoinGroupViewProps => ({
  code: '',
  codeMaxLength: 9,
  isChecking: false,
  preview: null,
  isJoining: false,
  onChangeCode: jest.fn(),
  onJoin: jest.fn(),
  onOpenAccount: jest.fn(),
  onCreateGroup: jest.fn(),
  ...props,
});

describe('JoinGroupView', () => {
  it('hands the typed code and offers to create a group', async () => {
    const props = createProps({ code: 'K7QM' });
    await render(<JoinGroupView {...props} />);

    await fireEvent.changeText(screen.getByTestId('join_group.code_input'), 'K7QM4');
    await fireEvent.press(screen.getByTestId('join_group.create_button'));
    await fireEvent.press(screen.getByTestId('join_group.my_account_button'));

    expect(screen.getByTestId('join_group.screen')).toBeTruthy();
    expect(screen.getByTestId('join_group.code_input')).toHaveProp('value', 'K7QM');
    expect(screen.queryByTestId('join_group.preview')).toBeNull();
    expect(props.onChangeCode).toHaveBeenCalledWith('K7QM4');
    expect(props.onCreateGroup).toHaveBeenCalled();
    expect(props.onOpenAccount).toHaveBeenCalled();
  });

  it('is a step of the sign-in without a way to close it', async () => {
    await render(<JoinGroupView {...createProps()} />);

    expect(screen.getByTestId('join_group.title')).toHaveTextContent(FR.joinGroup.title);
    expect(screen.queryByTestId('join_group.close_button')).toBeNull();
  });

  it('closes, without a way to the account, for a user who already has a group', async () => {
    const onClose = jest.fn();
    await render(<JoinGroupView {...createProps({ onClose, onOpenAccount: undefined })} />);

    await fireEvent.press(screen.getByTestId('join_group.close_button'));

    expect(screen.getByTestId('join_group.title')).toHaveTextContent(FR.joinGroup.otherTitle);
    expect(screen.queryByTestId('join_group.my_account_button')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows a placeholder while the code is checked', async () => {
    await render(<JoinGroupView {...createProps({ code: 'K7QM-4XRP', isChecking: true })} />);

    expect(screen.getByTestId('join_group.preview_skeleton')).toBeTruthy();
    expect(screen.queryByTestId('join_group.preview')).toBeNull();
  });

  it('shows the group of a valid code and joins it', async () => {
    const props = createProps({ code: 'K7QM-4XRP', preview: PREVIEW });
    await render(<JoinGroupView {...props} />);

    await fireEvent.press(screen.getByTestId('join_group.join_button'));

    expect(screen.getByTestId('join_group.group_name')).toHaveTextContent('Covoit’ du bureau');
    expect(props.onJoin).toHaveBeenCalled();
  });

  it('shows why a code leads nowhere under the field', async () => {
    await render(<JoinGroupView {...createProps({ codeError: 'Code inconnu.' })} />);

    expect(screen.getByTestId('join_group.code_error')).toHaveTextContent('Code inconnu.');
  });
});
