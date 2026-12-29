import { fireEvent, render, screen } from '@testing-library/react-native';

import { PasswordForm } from '@/features/auth/screens/SignInScreen/components/PasswordForm';
import { FR } from '@/locales';

const createProps = (
  props: Partial<Parameters<typeof PasswordForm>[0]> = {},
): Parameters<typeof PasswordForm>[0] => ({
  password: '',
  isVerifying: false,
  scope: 'sign_in',
  onChangePassword: jest.fn(),
  onVerify: jest.fn(),
  ...props,
});

describe('PasswordForm', () => {
  it('hides the password, and says which one to type', async () => {
    await render(<PasswordForm {...createProps({ password: 'secret' })} />);

    expect(screen.getByTestId('sign_in.password_input')).toHaveProp('secureTextEntry', true);
    expect(screen.getByText(FR.signIn.passwordHelp)).toBeTruthy();
  });

  it('hands the typed password, then signs in from the keyboard or the button', async () => {
    const props = createProps();
    await render(<PasswordForm {...props} />);
    const input = screen.getByTestId('sign_in.password_input');

    await fireEvent.changeText(input, 'secret');
    await fireEvent(input, 'submitEditing');
    await fireEvent.press(screen.getByTestId('sign_in.password_submit_button'));

    expect(props.onChangePassword).toHaveBeenCalledWith('secret');
    expect(props.onVerify).toHaveBeenCalledTimes(2);
  });

  it('shows why the password did not sign in, in place of the help', async () => {
    await render(<PasswordForm {...createProps({ error: 'Mot de passe refusé.' })} />);

    expect(screen.getByTestId('sign_in.password_error')).toHaveTextContent('Mot de passe refusé.');
    expect(screen.queryByText(FR.signIn.passwordHelp)).toBeNull();
  });

  it('locks the field and the button while checking the password', async () => {
    const props = createProps({ isVerifying: true });
    await render(<PasswordForm {...props} />);

    await fireEvent.press(screen.getByTestId('sign_in.password_submit_button'));

    expect(screen.getByTestId('sign_in.password_input')).toHaveProp('editable', false);
    expect(props.onVerify).not.toHaveBeenCalled();
  });
});
