import { fireEvent, render, screen } from '@testing-library/react-native';

import { FirstNameView } from '@/features/onboarding/screens/FirstNameScreen/FirstNameView';
import type { FirstNameViewModel } from '@/features/onboarding/screens/FirstNameScreen/types';

interface FirstNameViewProps extends FirstNameViewModel {
  onOpenAccount: () => void;
}

const createProps = (props: Partial<FirstNameViewProps> = {}): FirstNameViewProps => ({
  firstName: '',
  maxLength: 40,
  isSaving: false,
  onChangeFirstName: jest.fn(),
  onSubmit: jest.fn(),
  onOpenAccount: jest.fn(),
  ...props,
});

describe('FirstNameView', () => {
  it('shows the first name and hands what is typed', async () => {
    const props = createProps({ firstName: 'Lé' });
    await render(<FirstNameView {...props} />);

    await fireEvent.changeText(screen.getByTestId('first_name.first_name_input'), 'Léa');

    expect(screen.getByTestId('first_name.screen')).toBeTruthy();
    expect(screen.getByTestId('first_name.first_name_input')).toHaveProp('value', 'Lé');
    expect(screen.queryByTestId('first_name.first_name_error')).toBeNull();
    expect(props.onChangeFirstName).toHaveBeenCalledWith('Léa');
  });

  it('submits the first name and leads to the account', async () => {
    const props = createProps({ firstName: 'Léa' });
    await render(<FirstNameView {...props} />);

    await fireEvent.press(screen.getByTestId('first_name.submit_button'));
    await fireEvent.press(screen.getByTestId('first_name.my_account_button'));

    expect(props.onSubmit).toHaveBeenCalled();
    expect(props.onOpenAccount).toHaveBeenCalled();
  });

  it('shows what is wrong under the field', async () => {
    await render(<FirstNameView {...createProps({ error: 'Indique ton prénom.' })} />);

    expect(screen.getByTestId('first_name.first_name_error')).toHaveTextContent(
      'Indique ton prénom.',
    );
  });
});
