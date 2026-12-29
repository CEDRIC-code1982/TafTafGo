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
  onOpenTerms: jest.fn(),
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

  it('says that going on accepts the terms, and opens them', async () => {
    const props = createProps();
    await render(<FirstNameView {...props} />);

    await fireEvent.press(screen.getByTestId('first_name.terms_button'));

    expect(screen.getByTestId('first_name.terms_note')).toHaveTextContent(
      'En continuant, tu acceptes les conditions d’utilisation.',
    );
    expect(props.onOpenTerms).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('first_name.terms_error')).toBeNull();
  });

  it('says when the terms did not open', async () => {
    await render(<FirstNameView {...createProps({ termsError: 'La page ne s’ouvre pas.' })} />);

    expect(screen.getByTestId('first_name.terms_error')).toHaveTextContent(
      'La page ne s’ouvre pas.',
    );
  });
});
