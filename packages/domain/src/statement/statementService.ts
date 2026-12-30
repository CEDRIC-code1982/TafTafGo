import { err, ok, okAsync, Result, type ResultAsync } from 'neverthrow';

import { normalizeStatementName, toMonthlyStatement, toStatementError } from './helper';
import {
  StatementErrorCode,
  type StatementError,
  type StatementService,
  type StatementServiceParams,
} from './types';
import {
  DomainErrorCode,
  Feature,
  type DomainError,
  type GroupId,
  type LocalMonth,
} from '../shared/types';

/** Goes on when the condition is met, stops with the given code otherwise. */
const checkThat = (isMet: boolean, code: StatementError['code']): Result<void, StatementError> => {
  if (!isMet) {
    return err({ code });
  }

  return ok(undefined);
};

/**
 * Monthly carpool statements, that an employee creates on their phone and hands to their employer
 * themselves. The names typed for it go into the document and nowhere else.
 */
export const createStatementService = (params: StatementServiceParams): StatementService => {
  const { clock, entitlements, settlementRepository, statementPublisher } = params;

  const isFeatureOpen = (groupId: GroupId): ResultAsync<boolean, DomainError> =>
    entitlements.canUse({ kind: 'group', groupId }, Feature.EMPLOYER_STATEMENT);

  // The server lists the closed months only, those without any trip included.
  const isMonthClosed = (
    groupId: GroupId,
    month: LocalMonth,
  ): ResultAsync<boolean, StatementError> =>
    settlementRepository
      .listPastMonths(groupId)
      .map((pastMonths) => pastMonths.some((pastMonth) => pastMonth.month === month))
      .mapErr(toStatementError);

  const canCreateStatement: StatementService['canCreateStatement'] = (groupId, month) =>
    isFeatureOpen(groupId).andThen((isOpen): ResultAsync<boolean, StatementError> => {
      if (!isOpen) {
        return okAsync(false);
      }

      return isMonthClosed(groupId, month);
    });

  const createStatement: StatementService['createStatement'] = (request) => {
    const { groupId, month, timeZone } = request;

    return Result.combine([
      normalizeStatementName(request.employeeName),
      normalizeStatementName(request.employerName),
    ]).asyncAndThen(([employeeName, employerName]) =>
      isFeatureOpen(groupId)
        .andThen((isOpen) => checkThat(isOpen, DomainErrorCode.FORBIDDEN))
        .andThen(() => isMonthClosed(groupId, month))
        .andThen((isClosed) => checkThat(isClosed, StatementErrorCode.MONTH_NOT_CLOSED))
        .andThen(() => settlementRepository.getMonthTrips(groupId, month).mapErr(toStatementError))
        .andThen((monthTrips) =>
          clock
            .today(timeZone)
            .andThen((createdOn) =>
              toMonthlyStatement({ createdOn, employeeName, employerName, month }, monthTrips),
            ),
        )
        .andThen((statement) => statementPublisher.publish(statement)),
    );
  };

  const deleteStatements: StatementService['deleteStatements'] = () =>
    statementPublisher.deleteStatements();

  return { canCreateStatement, createStatement, deleteStatements };
};
