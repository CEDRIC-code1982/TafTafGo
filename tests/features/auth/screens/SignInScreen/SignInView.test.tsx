import { fireEvent, render, screen } from '@testing-library/react-native';

import { SignInView } from '@/features/auth/screens/SignInScreen/SignInView';
import { SignInStatus, type SignInViewModel } from '@/features/auth/screens/SignInScreen/types';

const createProps = (props: Partial<SignInViewModel> = {}): SignInViewModel => ({
  status: SignInStatus.EDITING,
  email: '',
  code: '',
  codeLength: 6,
  isPasswordRequired: false,
  password: '',
  onChangeEmail: jest.fn(),
  onBlurEmail: jest.fn(),
  onSubmit: jest.fn(),
  onChangeCode: jest.fn(),
  onVerify: jest.fn(),
  onChangePassword: jest.fn(),
  onVerifyPassword: jest.fn(),
  onChangeAddress: jest.fn(),
  onOpenPrivacyPolicy: jest.fn(),
  ...props,
});

describe('SignInView', () => {
  it('shows the field and the button to get a code', async () => {
    const props = createProps({ email: 'lea@example.com' });
    await render(<SignInView {...props} />);

    await fireEvent.press(screen.getByTestId('sign_in.submit_button'));

    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('value', 'lea@example.com');
    expect(
      screen.getByText(
        'Pas de mot de passe : on t’envoie un code à 6 chiffres, valable 15 minutes.',
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId('sign_in.code_input')).toBeNull();
    expect(screen.queryByTestId('sign_in.password_input')).toBeNull();
    expect(props.onSubmit).toHaveBeenCalled();
  });

  it('says that the app is for adults only before any sign-in', async () => {
    await render(<SignInView {...createProps()} />);

    expect(screen.getByText('L’app est réservée aux personnes de 18 ans et plus.')).toBeTruthy();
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

  it('shows why the code was not sent', async () => {
    await render(<SignInView {...createProps({ sendError: 'Pas de réseau.' })} />);

    expect(screen.getByTestId('sign_in.send_error')).toHaveTextContent('Pas de réseau.');
  });

  it('opens the privacy policy before any sign-in', async () => {
    const props = createProps();
    await render(<SignInView {...props} />);

    await fireEvent.press(screen.getByTestId('sign_in.privacy_button'));

    expect(props.onOpenPrivacyPolicy).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('sign_in.privacy_error')).toBeNull();
  });

  it('says when the privacy policy did not open', async () => {
    await render(<SignInView {...createProps({ privacyError: 'Page non ouverte.' })} />);

    expect(screen.getByTestId('sign_in.privacy_error')).toHaveTextContent('Page non ouverte.');
  });

  it('locks the form while sending', async () => {
    await render(<SignInView {...createProps({ status: SignInStatus.SENDING })} />);

    expect(screen.getByTestId('sign_in.submit_button.spinner')).toBeTruthy();
    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('editable', false);
  });

  it('replaces the button with the code field once the code is sent', async () => {
    const props = createProps({ status: SignInStatus.SENT, code: '0123' });
    await render(<SignInView {...props} />);

    await fireEvent.press(screen.getByTestId('sign_in.change_address_button'));

    expect(screen.getByTestId('sign_in.sent_card')).toHaveTextContent('Code envoyé', {
      exact: false,
    });
    expect(screen.queryByTestId('sign_in.submit_button')).toBeNull();
    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('editable', false);
    expect(screen.getByTestId('sign_in.code_input')).toHaveProp('value', '0123');
    expect(screen.getByTestId('sign_in.code_input')).toHaveProp('maxLength', 6);
    expect(props.onChangeAddress).toHaveBeenCalled();
  });

  it('hands the typed code and the request to sign in', async () => {
    const props = createProps({ status: SignInStatus.SENT });
    await render(<SignInView {...props} />);
    const input = screen.getByTestId('sign_in.code_input');

    await fireEvent.changeText(input, '012345');
    await fireEvent(input, 'submitEditing');
    await fireEvent.press(screen.getByTestId('sign_in.verify_button'));

    expect(props.onChangeCode).toHaveBeenCalledWith('012345');
    expect(props.onVerify).toHaveBeenCalledTimes(2);
  });

  it('shows why the code did not sign in', async () => {
    await render(
      <SignInView
        {...createProps({ status: SignInStatus.SENT, codeError: 'Ce code ne marche pas.' })}
      />,
    );

    expect(screen.getByTestId('sign_in.code_error')).toHaveTextContent('Ce code ne marche pas.');
  });

  it('locks the code field while checking the code', async () => {
    await render(<SignInView {...createProps({ status: SignInStatus.VERIFYING })} />);

    expect(screen.getByTestId('sign_in.verify_button.spinner')).toBeTruthy();
    expect(screen.getByTestId('sign_in.code_input')).toHaveProp('editable', false);
  });

  it('asks a demonstration account for its password in place of the code', async () => {
    const props = createProps({ isPasswordRequired: true, password: 'secret' });
    await render(<SignInView {...props} />);

    await fireEvent.changeText(screen.getByTestId('sign_in.password_input'), 'secret2');
    await fireEvent.press(screen.getByTestId('sign_in.password_submit_button'));
    await fireEvent.press(screen.getByTestId('sign_in.privacy_button'));

    expect(screen.getByTestId('sign_in.password_input')).toHaveProp('value', 'secret');
    expect(screen.queryByTestId('sign_in.submit_button')).toBeNull();
    expect(props.onChangePassword).toHaveBeenCalledWith('secret2');
    expect(props.onVerifyPassword).toHaveBeenCalledTimes(1);
    expect(props.onOpenPrivacyPolicy).toHaveBeenCalledTimes(1);
  });

  it('keeps the password form, locked, while checking the password', async () => {
    await render(
      <SignInView {...createProps({ isPasswordRequired: true, status: SignInStatus.VERIFYING })} />,
    );

    expect(screen.getByTestId('sign_in.password_submit_button.spinner')).toBeTruthy();
    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('editable', false);
    expect(screen.queryByTestId('sign_in.code_input')).toBeNull();
  });
});
