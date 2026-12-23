import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm } from 'react-hook-form';

import { useCreateGroup } from '../../../../../state';
import { CREATE_GROUP_FORM_SCHEMA, toCreateErrorMessage, type CreateGroupForm } from '../helper';
import type { CreateGroupViewModel } from '../types';
import { MAX_GROUP_NAME_LENGTH } from '@taftafgo/domain/types';

/**
 * Logic of the group creation screen: checks the name on submit, creates the group through the
 * state layer and turns a refusal into a message. Once created, the account moves on to the
 * screen that shares the invitation code.
 */
export const useCreateGroupViewModel = (): CreateGroupViewModel => {
  const createGroup = useCreateGroup();
  const form = useForm<CreateGroupForm>({
    resolver: zodResolver(CREATE_GROUP_FORM_SCHEMA),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { name: '' },
  });
  const nameField = useController({ control: form.control, name: 'name' });

  const handleChangeName = (name: string) => {
    nameField.field.onChange(name);
    // A new name makes the error of the previous attempt obsolete.
    if (createGroup.isError) {
      createGroup.reset();
    }
  };

  const handleSubmit = () => {
    form
      .handleSubmit((values) => {
        createGroup.mutate(values.name);
      })()
      .catch(() => undefined);
  };

  return {
    name: nameField.field.value,
    maxLength: MAX_GROUP_NAME_LENGTH,
    error: nameField.fieldState.error?.message ?? toCreateErrorMessage(createGroup.error),
    isCreating: createGroup.isPending,
    onChangeName: handleChangeName,
    onSubmit: handleSubmit,
  };
};
