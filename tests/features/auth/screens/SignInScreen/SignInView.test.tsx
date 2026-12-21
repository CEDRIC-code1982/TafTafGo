import { fireEvent, render, screen } from '@testing-library/react-native';

import { SignInView } from '@/features/auth/screens/SignInScreen/SignInView';
import { SignInStatus, type SignInViewModel } from '@/features/auth/screens/SignInScreen/types';

const createProps = (props: Partial<SignInViewModel> = {}): SignInViewModel => ({
  status: SignInStatus.EDITING,
  email: '',
  onChangeEmail: jest.fn(),
  onBlurEmail: jest.fn(),
  onSubmit: jest.fn(),
  onChangeAddress: jest.fn(),
  ...props,
});

describe('SignInView', () => {
  it('shows the field and the button to get a link', async () => {
    const props = createProps({ email: 'lea@example.com' });
    await render(<SignInView {...props} />);

    await fireEvent.press(screen.getByTestId('sign_in.submit_button'));

    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('value', 'lea@example.com');
    expect(
      screen.getByText('Pas de mot de passe : on t’envoie un lien valable 15 minutes.'),
    ).toBeTruthy();
    expect(props.onSubmit).toHaveBeenCalled();
  });

  it('hands the typed address and the end of the input', async () => {
    const props = createProps();
    await render(<SignInView {...props} />);
    const input = screen.getByTestId('sign_in.email_input');

    await fireEvent.changeText(input, 'lea@example.com');
    await fireEvent(input, 'blur');

    expect(props.onChangeEmail).toHaveBeenCalledWith('lea@example.com');
    expect(props.onBlurEmail).toHaveBeenCalled();
  });

  it('shows what is wrong with the address under the field', async () => {
    await render(<SignInView {...createProps({ emailError: 'Adresse incomplète.' })} />);

    expect(screen.getByTestId('sign_in.email_error')).toHaveTextContent('Adresse incomplète.');
  });

  it('shows why the link was not sent', async () => {
    await render(<SignInView {...createProps({ sendError: 'Pas de réseau.' })} />);

    expect(screen.getByTestId('sign_in.send_error')).toHaveTextContent('Pas de réseau.');
  });

  it('locks the form while sending', async () => {
    await render(<SignInView {...createProps({ status: SignInStatus.SENDING })} />);

    expect(screen.getByTestId('sign_in.submit_button.spinner')).toBeTruthy();
    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('editable', false);
  });

  it('replaces the button with the confirmation once the link is sent', async () => {
    const props = createProps({ status: SignInStatus.SENT });
    await render(<SignInView {...props} />);

    await fireEvent.press(screen.getByTestId('sign_in.change_address_button'));

    expect(screen.getByTestId('sign_in.sent_card')).toHaveTextContent('Lien envoyé', {
      exact: false,
    });
    expect(screen.queryByTestId('sign_in.submit_button')).toBeNull();
    expect(props.onChangeAddress).toHaveBeenCalled();
  });
});
