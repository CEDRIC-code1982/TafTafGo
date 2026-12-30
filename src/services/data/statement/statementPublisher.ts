import { err, errAsync, okAsync, ResultAsync, type Result } from 'neverthrow';

import { buildStatementHtml } from './statementHtml';
import { FR } from '../../../locales';
import type { FileSystemService } from '../../infra/fileSystem';
import { PRINT_CACHE_DIRECTORY, type PrintService } from '../../infra/print';
import type { ShareOutcome, SharingService } from '../../infra/sharing';
import {
  DomainErrorCode,
  StatementErrorCode,
  type MonthlyStatement,
  type StatementError,
  type StatementPublisher,
} from '@taftafgo/domain/types';

/** Folder of the cache that holds the statement being shared, and nothing else. */
const STATEMENT_DIRECTORY = 'statements';

const PDF_MIME_TYPE = 'application/pdf';
const PDF_UNIFORM_TYPE = 'com.adobe.pdf';

/** About 1.7 cm, on the four sides of every page. */
const PAGE_MARGIN_POINTS = 48;

export interface StatementPublisherParams {
  fileSystemService: FileSystemService;
  printService: PrintService;
  sharingService: SharingService;
}

const toStatementError = (): StatementError => ({ code: DomainErrorCode.UNEXPECTED });

/** The name the employer sees: it does not hold the one of the employee. */
const toFileName = (statement: MonthlyStatement): string =>
  `releve-covoiturage-${statement.month}.pdf`;

/**
 * Implements StatementPublisher: a PDF printed on the phone and handed to its share sheet. The
 * file names the employee and their employer: it is deleted as soon as nobody reads it any more.
 */
export const createStatementPublisher = (params: StatementPublisherParams): StatementPublisher => {
  const { fileSystemService, printService, sharingService } = params;

  // The folder of the printer too: the app may have been closed, or the move have failed, before
  // the file left it. Nothing else in the app prints. One failure does not prevent the other.
  const deleteStatements: StatementPublisher['deleteStatements'] = () =>
    ResultAsync.combineWithAllErrors([
      fileSystemService.deleteCacheDirectory(STATEMENT_DIRECTORY),
      fileSystemService.deleteCacheDirectory(PRINT_CACHE_DIRECTORY),
    ])
      .map(() => undefined)
      .mapErr(toStatementError);

  // A file that cannot be deleted now is deleted at the next statement or the next launch: the
  // user has nothing to do about it.
  const cleanUp = (): ResultAsync<void, never> =>
    deleteStatements().orElse(() => okAsync<void, never>(undefined));

  const checkSharing = (): ResultAsync<void, StatementError> =>
    sharingService
      .isAvailable()
      .mapErr(toStatementError)
      .andThen((isAvailable) => {
        if (!isAvailable) {
          return errAsync<void, StatementError>({ code: StatementErrorCode.SHARING_UNAVAILABLE });
        }

        return okAsync<void, StatementError>(undefined);
      });

  const createFile = (statement: MonthlyStatement): ResultAsync<string, StatementError> =>
    printService
      .printToPdf({
        buildHtml: (pageCss) => buildStatementHtml(statement, pageCss),
        marginPoints: PAGE_MARGIN_POINTS,
      })
      .andThen((uri) =>
        fileSystemService.moveToCache({
          uri,
          directoryName: STATEMENT_DIRECTORY,
          fileName: toFileName(statement),
        }),
      )
      .mapErr(toStatementError);

  const share = (uri: string): ResultAsync<ShareOutcome, StatementError> =>
    sharingService
      .shareFile({
        uri,
        mimeType: PDF_MIME_TYPE,
        uniformType: PDF_UNIFORM_TYPE,
        title: FR.statementDocument.shareTitle,
      })
      .mapErr(toStatementError);

  const createAndShare = (statement: MonthlyStatement): ResultAsync<void, StatementError> =>
    createFile(statement)
      .andThen(share)
      .andThen(({ isFileReleased }): ResultAsync<void, StatementError> => {
        if (!isFileReleased) {
          return okAsync(undefined);
        }

        return cleanUp();
      })
      .orElse((error) => cleanUp().andThen(() => err(error)));

  // One statement at a time: each one starts and ends by deleting the files, and would take away
  // the one another share is offering.
  let isPublishing = false;

  const publishAlone = async (
    statement: MonthlyStatement,
  ): Promise<Result<void, StatementError>> => {
    isPublishing = true;
    try {
      return await checkSharing()
        .andThen(cleanUp)
        .andThen(() => createAndShare(statement));
    } finally {
      isPublishing = false;
    }
  };

  const publish: StatementPublisher['publish'] = (statement) => {
    if (isPublishing) {
      return errAsync(toStatementError());
    }

    return new ResultAsync(publishAlone(statement));
  };

  return { publish, deleteStatements };
};
