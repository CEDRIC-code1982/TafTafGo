import {
  STATEMENT_FORM_SCHEMA,
  toStatementErrorMessage,
} from '@/features/settlement/screens/StatementScreen/helper';
import { FR } from '@/locales';
import { DomainErrorCode, StatementErrorCode } from '@taftafgo/domain/types';

const NAMES = { employeeName: 'Alix Martin', employerName: 'Atelier des Lilas' };

describe('STATEMENT_FORM_SCHEMA', () => {
  it('keeps the names without their surrounding spaces', () => {
    const names = { employeeName: ' Alix Martin ', employerName: '  Atelier des Lilas' };

    expect(STATEMENT_FORM_SCHEMA.parse(names)).toEqual(NAMES);
  });

  it('asks for each name on its own field', () => {
    const result = STATEMENT_FORM_SCHEMA.safeParse({ employeeName: ' ', employerName: '' });

    expect(result.error?.flatten().fieldErrors).toEqual({
      employeeName: [FR.statement.employeeRequired],
      employerName: [FR.statement.employerRequired],
    });
  });

  it('takes 100 characters, not one more', () => {
    const longestName = 'A'.repeat(100);
    const tooLongName = 'A'.repeat(101);

    expect(STATEMENT_FORM_SCHEMA.safeParse({ ...NAMES, employeeName: longestName }).success).toBe(
      true,
    );
    const result = STATEMENT_FORM_SCHEMA.safeParse({
      employeeName: tooLongName,
      employerName: tooLongName,
    });
    expect(result.error?.flatten().fieldErrors).toEqual({
      employeeName: [FR.statement.tooLong(100)],
      employerName: [FR.statement.tooLong(100)],
    });
  });
});

describe('toStatementErrorMessage', () => {
  it('says nothing without an error', () => {
    expect(toStatementErrorMessage(null)).toBeNull();
  });

  it.each([
    [StatementErrorCode.INVALID_NAME, FR.statement.invalidName],
    [StatementErrorCode.MONTH_NOT_CLOSED, FR.statement.monthNotClosed],
    [StatementErrorCode.EMPTY_MONTH, FR.statement.emptyMonth],
    [StatementErrorCode.SHARING_UNAVAILABLE, FR.statement.sharingUnavailable],
    [DomainErrorCode.FORBIDDEN, FR.statement.forbidden],
    [DomainErrorCode.OFFLINE, FR.statement.offline],
    [DomainErrorCode.UNEXPECTED, FR.statement.unexpected],
    [DomainErrorCode.NOT_FOUND, FR.statement.unexpected],
  ])('explains %s', (code, message) => {
    expect(toStatementErrorMessage({ code })).toBe(message);
  });
});
