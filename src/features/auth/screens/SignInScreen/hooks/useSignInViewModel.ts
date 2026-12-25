import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useController, useForm } from 'react-hook-form';

import { PRIVACY_POLICY_URL } from '../../../../../core/webPages';
import { useWebPage } from '../../../../../hooks';
import { FR } from '../../../../../locales';
import { useRequestSignInLink, useSignInWithEmailCode } from '../../../../../state';
import {
  SIGN_IN_FORM_SCHEMA,
  toCodeErrorMessage,
  toEmailErrorMessage,
  toSendErrorMessage,
  type SignInForm,
} from '../helper';
import { SignInStatus, type SignInViewModel } from '../types';
import { EMAIL_CODE_LENGTH } from '@taftafgo/domain/types';

const DIGIT_PATTERN = /\d/g;

interface StatusFlags {
  isSending: boolean;
  isSent: boolean;
  isVerifying: boolean;
}

const getStatus = (flags: StatusFlags): SignInStatus => {
  if (flags.isSending) {
    return SignInStatus.SENDING;
  }
  if (flags.isVerifying) {
    return SignInStatus.VERIFYING;
  }
  if (flags.isSent) {
    return SignInStatus.SENT;
  }

  return SignInStatus.EDITING;
};

/** The digits of what was typed or pasted, e.g. "012 345" from the e-mail. */
const toDigits = (text: string): string => (text.match(DIGIT_PATTERN) ?? []).join('');

/**
 * Logic of the sign-in screen: checks the address when the field loses focus, asks for a code
 * through the state layer, then signs in with the code typed and turns every outcome into
 * messages for SignInView. A complete code is checked at once, as when the keyboard fills it in.
 */
export const useSignInViewModel = (): SignInViewModel => {
  const requestCode = useRequestSignInLink();
  const signIn = useSignInWithEmailCode();
  const privacyPolicy = useWebPage(PRIVACY_POLICY_URL);
  const [code, setCode] = useState('');
  const form = useForm<SignInForm>({
    resolver: zodResolver(SIGN_IN_FORM_SCHEMA),
    mode: 'onBlur',
    reValidateMode: 'onBlur',
    defaultValues: { email: '' },
  });
  const emailField = useController({ control: form.control, name: 'email' });

  const verify = (emailCode: string) => {
    signIn.mutate({ email: emailField.field.value, code: emailCode });
  };

  const handleChangeEmail = (email: string) => {
    emailField.field.onChange(email);
    // A new address makes the error of the previous attempt obsolete.
    if (requestCode.isError) {
      requestCode.reset();
    }
  };

  const handleSubmit = () => {
    form
      .handleSubmit((values) => {
        requestCode.mutate(values.email);
      })()
      .catch(() => undefined);
  };

  const handleChangeCode = (text: string) => {
    const digits = toDigits(text).slice(0, EMAIL_CODE_LENGTH);
    setCode(digits);
    if (signIn.isError) {
      signIn.reset();
    }
    if (digits.length === EMAIL_CODE_LENGTH && !signIn.isPending) {
      verify(digits);
    }
  };

  const handleChangeAddress = () => {
    setCode('');
    signIn.reset();
    requestCode.reset();
  };

  return {
    status: getStatus({
      isSending: requestCode.isPending,
      isSent: requestCode.isSuccess,
      isVerifying: signIn.isPending || signIn.isSuccess,
    }),
    email: emailField.field.value,
    emailError: emailField.fieldState.error?.message ?? toEmailErrorMessage(requestCode.error),
    sendError: toSendErrorMessage(requestCode.error),
    code,
    codeLength: EMAIL_CODE_LENGTH,
    codeError: toCodeErrorMessage(signIn.error),
    privacyError: privacyPolicy.hasFailed ? FR.privacy.openFailed : undefined,
    onChangeEmail: handleChangeEmail,
    onBlurEmail: emailField.field.onBlur,
    onSubmit: handleSubmit,
    onChangeCode: handleChangeCode,
    onVerify: () => verify(code),
    onChangeAddress: handleChangeAddress,
    onOpenPrivacyPolicy: privacyPolicy.onOpen,
  };
};
