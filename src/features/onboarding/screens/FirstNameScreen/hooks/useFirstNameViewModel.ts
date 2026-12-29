import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm } from 'react-hook-form';

import { TERMS_URL } from '../../../../../core/webPages';
import { useWebPage } from '../../../../../hooks';
import { FR } from '../../../../../locales';
import { useSetFirstName } from '../../../../../state';
import { FIRST_NAME_FORM_SCHEMA, toSaveErrorMessage, type FirstNameForm } from '../helper';
import type { FirstNameViewModel } from '../types';
import { MAX_FIRST_NAME_LENGTH } from '@taftafgo/domain/types';

/**
 * Logic of the first-name screen: checks the name on submit, saves it through the state layer
 * and turns a refusal into a message. Once saved, the account moves on to the group step. Also
 * opens the terms of use, accepted by going on.
 */
export const useFirstNameViewModel = (): FirstNameViewModel => {
  const setFirstName = useSetFirstName();
  const terms = useWebPage(TERMS_URL);
  const form = useForm<FirstNameForm>({
    resolver: zodResolver(FIRST_NAME_FORM_SCHEMA),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { firstName: '' },
  });
  const firstNameField = useController({ control: form.control, name: 'firstName' });

  const handleChangeFirstName = (firstName: string) => {
    firstNameField.field.onChange(firstName);
    // A new name makes the error of the previous attempt obsolete.
    if (setFirstName.isError) {
      setFirstName.reset();
    }
  };

  const handleSubmit = () => {
    form
      .handleSubmit((values) => {
        setFirstName.mutate(values.firstName);
      })()
      .catch(() => undefined);
  };

  return {
    firstName: firstNameField.field.value,
    maxLength: MAX_FIRST_NAME_LENGTH,
    error: firstNameField.fieldState.error?.message ?? toSaveErrorMessage(setFirstName.error),
    isSaving: setFirstName.isPending,
    termsError: terms.hasFailed ? FR.terms.openFailed : undefined,
    onChangeFirstName: handleChangeFirstName,
    onSubmit: handleSubmit,
    onOpenTerms: terms.onOpen,
  };
};
