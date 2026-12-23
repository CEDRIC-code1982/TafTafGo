import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm } from 'react-hook-form';

import { useCreateGroup, type NewGroup } from '../../../../../state';
import { CREATE_GROUP_FORM_SCHEMA, toCreateErrorMessage, type CreateGroupForm } from '../helper';
import type { CreateGroupViewModel } from '../types';
import { MAX_GROUP_NAME_LENGTH } from '@taftafgo/domain/types';

interface CreateGroupParams {
  /** Another group than the first one is created: called with it and its invitation code. */
  onCreated?: (group: NewGroup) => void;
}

/**
 * Logic of the group creation screen: checks the name on submit, creates the group through the
 * state layer and turns a refusal into a message. Once the first group is created, the account
 * moves on by itself to the screen that shares the invitation code; for another group,
 * `onCreated` leads there.
 */
export const useCreateGroupViewModel = (params: CreateGroupParams = {}): CreateGroupViewModel => {
  const createGroup = useCreateGroup({ isOtherGroup: params.onCreated !== undefined });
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
        createGroup.mutate(values.name, {
          onSuccess: (created) => params.onCreated?.({ ...created, name: values.name }),
        });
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
