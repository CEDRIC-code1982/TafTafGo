import { waitFor } from '@testing-library/react-native';
import { errAsync, ok, okAsync, ResultAsync } from 'neverthrow';

import { aMonthlyStatement } from '../../../utils/statementFixtures';
import { createStatementPublisher } from '@/services/data/statement';
import { buildStatementHtml } from '@/services/data/statement/statementHtml';
import type { FileSystemService } from '@/services/infra/fileSystem';
import type { PrintService } from '@/services/infra/print';
import type { SharingService } from '@/services/infra/sharing';
import { DomainErrorCode, StatementErrorCode } from '@taftafgo/domain/types';

const PRINTED = 'Print/1A2B.pdf';
const NOVEMBER = 'statements/releve-covoiturage-2026-11.pdf';
const OCTOBER = 'statements/releve-covoiturage-2026-10.pdf';

/**
 * A phone that prints, moves, deletes and shares, with the files of its cache. The steps are
 * listed in the order they happen, a share with the files there were at that time.
 */
const createPhone = (initialFiles: string[] = []) => {
  const files = new Set(initialFiles);
  const steps: string[] = [];
  const fileSystemService: jest.Mocked<FileSystemService> = {
    moveToCache: jest.fn<
      ReturnType<FileSystemService['moveToCache']>,
      Parameters<FileSystemService['moveToCache']>
    >(({ uri, directoryName, fileName }) => {
      const destination = `${directoryName}/${fileName}`;
      steps.push(`move ${uri}`);
      files.delete(uri);
      files.add(destination);

      return okAsync(destination);
    }),
    deleteCacheDirectory: jest.fn<
      ReturnType<FileSystemService['deleteCacheDirectory']>,
      Parameters<FileSystemService['deleteCacheDirectory']>
    >((directoryName) => {
      steps.push(`delete ${directoryName}`);
      for (const file of [...files]) {
        if (file.startsWith(`${directoryName}/`)) {
          files.delete(file);
        }
      }

      return okAsync(undefined);
    }),
  };
  const printService: jest.Mocked<PrintService> = {
    printToPdf: jest.fn<
      ReturnType<PrintService['printToPdf']>,
      Parameters<PrintService['printToPdf']>
    >(() => {
      steps.push('print');
      files.add(PRINTED);

      return okAsync(PRINTED);
    }),
  };
  const sharingService: jest.Mocked<SharingService> = {
    isAvailable: jest.fn<ReturnType<SharingService['isAvailable']>, []>(() => okAsync(true)),
    shareFile: jest.fn<
      ReturnType<SharingService['shareFile']>,
      Parameters<SharingService['shareFile']>
    >(() => {
      steps.push(`share ${[...files].join(', ')}`);

      return okAsync({ isFileReleased: true });
    }),
  };

  return {
    fileSystemService,
    printService,
    sharingService,
    steps,
    listFiles: () => [...files],
    publisher: createStatementPublisher({ fileSystemService, printService, sharingService }),
  };
};

describe('createStatementPublisher', () => {
  describe('publish', () => {
    it('deletes the earlier statements, prints, renames, shares, then deletes the file', async () => {
      const phone = createPhone([OCTOBER, 'Print/old.pdf', 'images/logo.png']);

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published.isOk()).toBe(true);
      expect(phone.steps).toEqual([
        'delete statements',
        'delete Print',
        'print',
        `move ${PRINTED}`,
        `share images/logo.png, ${NOVEMBER}`,
        'delete statements',
        'delete Print',
      ]);
      expect(phone.listFiles()).toEqual(['images/logo.png']);
    });

    it('prints the statement with the page rules of the phone and margins of 48 points', async () => {
      const phone = createPhone();
      const statement = aMonthlyStatement();

      await phone.publisher.publish(statement);

      const request = phone.printService.printToPdf.mock.calls[0]?.[0];
      expect(request?.marginPoints).toBe(48);
      expect(request?.buildHtml('@page { margin: 1pt; }')).toBe(
        buildStatementHtml(statement, '@page { margin: 1pt; }'),
      );
    });

    it('shares a PDF under a name that holds the month only', async () => {
      const phone = createPhone();

      await phone.publisher.publish(aMonthlyStatement());

      expect(phone.sharingService.shareFile.mock.calls).toEqual([
        [
          {
            uri: NOVEMBER,
            mimeType: 'application/pdf',
            uniformType: 'com.adobe.pdf',
            title: 'Partager mon relevé',
          },
        ],
      ]);
    });

    it('keeps the file while the chosen app may still read it, until the next statement', async () => {
      const phone = createPhone([OCTOBER]);
      phone.sharingService.shareFile.mockReturnValue(okAsync({ isFileReleased: false }));

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published.isOk()).toBe(true);
      expect(phone.listFiles()).toEqual([NOVEMBER]);
    });

    it('creates and deletes nothing on a phone that cannot share', async () => {
      const phone = createPhone([OCTOBER]);
      phone.sharingService.isAvailable.mockReturnValue(okAsync(false));

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published._unsafeUnwrapErr()).toEqual({
        code: StatementErrorCode.SHARING_UNAVAILABLE,
      });
      expect(phone.steps).toEqual([]);
    });

    it('creates nothing when the phone does not tell whether it can share', async () => {
      const phone = createPhone();
      phone.sharingService.isAvailable.mockReturnValue(errAsync({ message: 'module missing' }));

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      expect(phone.steps).toEqual([]);
    });

    it('fails without sharing when the printing fails, and leaves no unfinished file', async () => {
      const phone = createPhone();
      phone.printService.printToPdf.mockImplementation(() => errAsync({ message: 'no web view' }));

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      expect(phone.sharingService.shareFile).not.toHaveBeenCalled();
      expect(phone.steps.slice(-2)).toEqual(['delete statements', 'delete Print']);
      expect(phone.listFiles()).toEqual([]);
    });

    it('deletes the printed file when it cannot be moved', async () => {
      const phone = createPhone();
      phone.fileSystemService.moveToCache.mockReturnValue(errAsync({ message: 'disk full' }));

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      expect(phone.sharingService.shareFile).not.toHaveBeenCalled();
      expect(phone.listFiles()).toEqual([]);
    });

    it('deletes the statement when the share fails', async () => {
      const phone = createPhone();
      phone.sharingService.shareFile.mockReturnValue(errAsync({ message: 'share in progress' }));

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      expect(phone.listFiles()).toEqual([]);
    });

    it('refuses a second statement while one is being shared, and leaves its file alone', async () => {
      const phone = createPhone();
      let closeSheet: () => void = () => undefined;
      phone.sharingService.shareFile.mockImplementationOnce(
        () =>
          new ResultAsync(
            new Promise((resolve) => {
              closeSheet = () => resolve(ok({ isFileReleased: true }));
            }),
          ),
      );
      const first = phone.publisher.publish(aMonthlyStatement());
      await waitFor(() => expect(phone.sharingService.shareFile).toHaveBeenCalledTimes(1));

      const second = await phone.publisher.publish(aMonthlyStatement());

      expect(second._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      expect(phone.printService.printToPdf).toHaveBeenCalledTimes(1);
      expect(phone.listFiles()).toEqual([NOVEMBER]);

      closeSheet();
      expect((await first).isOk()).toBe(true);
    });

    it('takes the next statement once the previous one is over, failed or not', async () => {
      const phone = createPhone();
      phone.printService.printToPdf.mockReturnValueOnce(errAsync({ message: 'no web view' }));

      const published = [
        await phone.publisher.publish(aMonthlyStatement()),
        await phone.publisher.publish(aMonthlyStatement()),
        await phone.publisher.publish(aMonthlyStatement()),
      ];

      expect(published.map((result) => result.isOk())).toEqual([false, true, true]);
    });

    it('succeeds when only the deletions fail: the user has nothing to do about it', async () => {
      const phone = createPhone();
      phone.fileSystemService.deleteCacheDirectory.mockReturnValue(
        errAsync({ message: 'access refused' }),
      );

      const published = await phone.publisher.publish(aMonthlyStatement());

      expect(published.isOk()).toBe(true);
      expect(phone.sharingService.shareFile).toHaveBeenCalledTimes(1);
    });
  });

  describe('deleteStatements', () => {
    it('deletes the shared statements and what the printer left, nothing else', async () => {
      const phone = createPhone([OCTOBER, PRINTED, 'images/logo.png']);

      const deleted = await phone.publisher.deleteStatements();

      expect(deleted.isOk()).toBe(true);
      expect(phone.listFiles()).toEqual(['images/logo.png']);
    });

    it('tells a deletion that failed, after trying the other folder', async () => {
      const phone = createPhone([OCTOBER, PRINTED]);
      phone.fileSystemService.deleteCacheDirectory.mockReturnValueOnce(
        errAsync({ message: 'access refused' }),
      );

      const deleted = await phone.publisher.deleteStatements();

      expect(deleted._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
      expect(phone.listFiles()).toEqual([OCTOBER]);
    });
  });
});
