import { fireEvent, render, screen } from '@testing-library/react-native';

import { CreateGroupView } from '@/features/onboarding/screens/CreateGroupScreen/CreateGroupView';
import type { CreateGroupViewModel } from '@/features/onboarding/screens/CreateGroupScreen/types';

interface CreateGroupViewProps extends CreateGroupViewModel {
  onBack: () => void;
  onClose?: () => void;
}

const createProps = (props: Partial<CreateGroupViewProps> = {}): CreateGroupViewProps => ({
  name: '',
  maxLength: 80,
  isCreating: false,
  onChangeName: jest.fn(),
  onSubmit: jest.fn(),
  onBack: jest.fn(),
  ...props,
});

describe('CreateGroupView', () => {
  it('hands the typed name, creates the group and goes back', async () => {
    const props = createProps({ name: 'Les Lève' });
    await render(<CreateGroupView {...props} />);

    await fireEvent.changeText(screen.getByTestId('create_group.name_input'), 'Les Lève-tôt');
    await fireEvent.press(screen.getByTestId('create_group.submit_button'));
    await fireEvent.press(screen.getByTestId('create_group.back_button'));

    expect(screen.getByTestId('create_group.screen')).toBeTruthy();
    expect(screen.getByTestId('create_group.name_input')).toHaveProp('value', 'Les Lève');
    expect(props.onChangeName).toHaveBeenCalledWith('Les Lève-tôt');
    expect(props.onSubmit).toHaveBeenCalled();
    expect(props.onBack).toHaveBeenCalled();
  });

  it('is a step of the sign-in without a way to close it', async () => {
    await render(<CreateGroupView {...createProps()} />);

    expect(screen.queryByTestId('create_group.close_button')).toBeNull();
    expect(screen.queryByTestId('create_group.warning')).toBeNull();
  });

  it('closes, and warns that the group stays, for a user who already has one', async () => {
    const onClose = jest.fn();
    await render(<CreateGroupView {...createProps({ onClose })} />);

    await fireEvent.press(screen.getByTestId('create_group.close_button'));

    expect(screen.getByTestId('create_group.warning')).toBeTruthy();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows what is wrong under the field', async () => {
    await render(<CreateGroupView {...createProps({ error: 'Indique le nom du groupe.' })} />);

    expect(screen.getByTestId('create_group.name_error')).toHaveTextContent(
      'Indique le nom du groupe.',
    );
  });
});
