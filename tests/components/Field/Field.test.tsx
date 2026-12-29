import { fireEvent, render, screen } from '@testing-library/react-native';

import { Field } from '@/components/Field';

const renderField = (props: Partial<Parameters<typeof Field>[0]> = {}) => {
  return render(
    <Field
      label="Ton e-mail"
      onChangeText={jest.fn()}
      testID="sign_in.email"
      value=""
      {...props}
    />,
  );
};

describe('Field', () => {
  it('shows its label and its help', async () => {
    await renderField({ help: 'Un lien valable 15 minutes.' });

    expect(screen.getByText('Ton e-mail')).toBeTruthy();
    expect(screen.getByText('Un lien valable 15 minutes.')).toBeTruthy();
    expect(screen.getByLabelText('Ton e-mail')).toBeTruthy();
  });

  it('shows the error in place of the help', async () => {
    await renderField({ help: 'Un lien valable 15 minutes.', error: 'Adresse incomplète.' });

    expect(screen.getByTestId('sign_in.email_error')).toHaveTextContent('Adresse incomplète.');
    expect(screen.queryByText('Un lien valable 15 minutes.')).toBeNull();
  });

  it('leaves the case alone by default', async () => {
    await renderField();

    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('autoCapitalize', 'none');
  });

  it('capitalises when asked to', async () => {
    await renderField({ autoCapitalize: 'words' });

    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('autoCapitalize', 'words');
  });

  it('shows a code large and centered', async () => {
    await renderField({ isCode: true });

    expect(screen.getByTestId('sign_in.email_input')).toHaveStyle({ textAlign: 'center' });
  });

  it('hides what is typed only when asked to', async () => {
    await renderField({ isSecret: true });
    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('secureTextEntry', true);

    await screen.rerender(
      <Field label="Ton e-mail" onChangeText={jest.fn()} testID="sign_in.email" value="" />,
    );

    expect(screen.getByTestId('sign_in.email_input')).not.toHaveProp('secureTextEntry', true);
  });

  it('caps the length of the input when asked to', async () => {
    await renderField({ maxLength: 6 });

    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('maxLength', 6);
  });

  it('hands every change of the value, then the end of the input', async () => {
    const onChangeText = jest.fn();
    const onBlur = jest.fn();
    const onSubmitEditing = jest.fn();
    await renderField({ onChangeText, onBlur, onSubmitEditing });
    const input = screen.getByTestId('sign_in.email_input');

    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, 'lea@example.com');
    await fireEvent(input, 'submitEditing');
    await fireEvent(input, 'blur');

    expect(onChangeText).toHaveBeenCalledWith('lea@example.com');
    expect(onSubmitEditing).toHaveBeenCalled();
    expect(onBlur).toHaveBeenCalled();
  });

  it('refuses input while disabled', async () => {
    await renderField({ isDisabled: true });

    expect(screen.getByTestId('sign_in.email_input')).toHaveProp('editable', false);
  });
});
