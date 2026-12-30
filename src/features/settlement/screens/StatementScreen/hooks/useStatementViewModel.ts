import { zodResolver } from '@hookform/resolvers/zod';
import { useController, useForm } from 'react-hook-form';

import { formatOfMonth, FR } from '../../../../../locales';
import { useCreateStatement, useToday } from '../../../../../state';
import { STATEMENT_FORM_SCHEMA, toStatementErrorMessage, type StatementForm } from '../helper';
import type { StatementViewModel } from '../types';
import { MAX_STATEMENT_NAME_LENGTH, type GroupId, type LocalMonth } from '@taftafgo/domain/types';

/**
 * Logic of the statement screen: checks the two names on submit, then creates the statement of
 * the month and offers to share it. The names start blank and live in this form only.
 *
 * Nothing is announced afterwards: the phone does not tell a share from a share sheet closed
 * without sharing. The form stays, ready for another attempt.
 */
export const useStatementViewModel = (groupId: GroupId, month: LocalMonth): StatementViewModel => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const createStatement = useCreateStatement();
  const form = useForm<StatementForm>({
    resolver: zodResolver(STATEMENT_FORM_SCHEMA),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { employeeName: '', employerName: '' },
  });
  const employeeField = useController({ control: form.control, name: 'employeeName' });
  const employerField = useController({ control: form.control, name: 'employerName' });

  // A new name makes the error of the previous attempt obsolete.
  const resetRefusal = () => {
    if (createStatement.isError) {
      createStatement.reset();
    }
  };

  const handleChangeEmployeeName = (name: string) => {
    employeeField.field.onChange(name);
    resetRefusal();
  };

  const handleChangeEmployerName = (name: string) => {
    employerField.field.onChange(name);
    resetRefusal();
  };

  const handleSubmit = () => {
    form
      .handleSubmit((names) => createStatement.mutate({ groupId, month, timeZone, ...names }))()
      .catch(() => undefined);
  };

  return {
    title: FR.statement.title(formatOfMonth(month, today.data)),
    employeeName: employeeField.field.value,
    employerName: employerField.field.value,
    maxLength: MAX_STATEMENT_NAME_LENGTH,
    employeeError: employeeField.fieldState.error?.message,
    employerError: employerField.fieldState.error?.message,
    error: toStatementErrorMessage(createStatement.error),
    isCreating: createStatement.isPending,
    onChangeEmployeeName: handleChangeEmployeeName,
    onChangeEmployerName: handleChangeEmployerName,
    onSubmit: handleSubmit,
  };
};
