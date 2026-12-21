import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm } from 'react-hook-form';

import { useRequestSignInLink } from '../../../../../state';
import {
  SIGN_IN_FORM_SCHEMA,
  toEmailErrorMessage,
  toSendErrorMessage,
  type SignInForm,
} from '../helper';
import { SignInStatus, type SignInViewModel } from '../types';

const getStatus = (isPending: boolean, isSuccess: boolean): SignInStatus => {
  if (isPending) {
    return SignInStatus.SENDING;
  }
  if (isSuccess) {
    return SignInStatus.SENT;
  }

  return SignInStatus.EDITING;
};

/**
 * Logic of the sign-in screen: checks the address when the field loses focus, sends the link
 * through the state layer and turns its outcome into messages for SignInView.
 */
export const useSignInViewModel = (): SignInViewModel => {
  const requestLink = useRequestSignInLink();
  const form = useForm<SignInForm>({
    resolver: zodResolver(SIGN_IN_FORM_SCHEMA),
    mode: 'onBlur',
    reValidateMode: 'onBlur',
    defaultValues: { email: '' },
  });
  const emailField = useController({ control: form.control, name: 'email' });

  const handleChangeEmail = (email: string) => {
    emailField.field.onChange(email);
    // A new address makes the error of the previous attempt obsolete.
    if (requestLink.isError) {
      requestLink.reset();
    }
  };

  const handleSubmit = () => {
    form
      .handleSubmit((values) => {
        requestLink.mutate(values.email);
      })()
      .catch(() => undefined);
  };

  return {
    status: getStatus(requestLink.isPending, requestLink.isSuccess),
    email: emailField.field.value,
    emailError: emailField.fieldState.error?.message ?? toEmailErrorMessage(requestLink.error),
    sendError: toSendErrorMessage(requestLink.error),
    onChangeEmail: handleChangeEmail,
    onBlurEmail: emailField.field.onBlur,
    onSubmit: handleSubmit,
    onChangeAddress: () => requestLink.reset(),
  };
};
