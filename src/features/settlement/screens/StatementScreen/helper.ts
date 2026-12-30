import { z } from 'zod';

import { FR } from '../../../../locales';
import {
  DomainErrorCode,
  MAX_STATEMENT_NAME_LENGTH,
  StatementErrorCode,
  type StatementError,
} from '@taftafgo/domain/types';

const toNameSchema = (required: string) =>
  z
    .string()
    .trim()
    .min(1, required)
    .max(MAX_STATEMENT_NAME_LENGTH, FR.statement.tooLong(MAX_STATEMENT_NAME_LENGTH));

/** The statement form, checked on submit. */
export const STATEMENT_FORM_SCHEMA = z.object({
  employeeName: toNameSchema(FR.statement.employeeRequired),
  employerName: toNameSchema(FR.statement.employerRequired),
});

export type StatementForm = z.infer<typeof STATEMENT_FORM_SCHEMA>;

/** The message above the button for any reason the statement was not created. */
export const toStatementErrorMessage = (error: StatementError | null): string | null => {
  switch (error?.code) {
    case undefined:
      return null;
    case StatementErrorCode.INVALID_NAME:
      return FR.statement.invalidName;
    case StatementErrorCode.MONTH_NOT_CLOSED:
      return FR.statement.monthNotClosed;
    case StatementErrorCode.EMPTY_MONTH:
      return FR.statement.emptyMonth;
    case StatementErrorCode.SHARING_UNAVAILABLE:
      return FR.statement.sharingUnavailable;
    case DomainErrorCode.FORBIDDEN:
      return FR.statement.forbidden;
    case DomainErrorCode.OFFLINE:
      return FR.statement.offline;
    default:
      return FR.statement.unexpected;
  }
};
