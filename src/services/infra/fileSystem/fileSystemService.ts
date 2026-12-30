import { Directory, File, Paths } from 'expo-file-system';
import { ResultAsync } from 'neverthrow';

import type { FileSystemError, FileSystemService } from './types';

const toFileSystemError = (cause: unknown): FileSystemError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

/** Implements the file system with expo-file-system, the only file of the app that imports it. */
export const createFileSystemService = (): FileSystemService => {
  // The native module throws on a missing file, a full disk or a refused access: no exception
  // leaves this service, not even one thrown before the promise exists. A build without the module
  // is another matter: importing expo-file-system throws there, so the app needs a build made
  // with it.
  const attempt = <T>(call: () => T | Promise<T>): ResultAsync<T, FileSystemError> =>
    ResultAsync.fromPromise(
      Promise.resolve().then(() => call()),
      toFileSystemError,
    );

  const moveToCache: FileSystemService['moveToCache'] = ({ uri, directoryName, fileName }) =>
    attempt(async () => {
      const directory = new Directory(Paths.cache, directoryName);
      directory.create({ intermediates: true, idempotent: true });
      const destination = new File(directory, fileName);
      await new File(uri).move(destination, { overwrite: true });

      return destination.uri;
    });

  // Deleting a folder that does not exist throws.
  const deleteCacheDirectory: FileSystemService['deleteCacheDirectory'] = (directoryName) =>
    attempt(() => {
      const directory = new Directory(Paths.cache, directoryName);
      if (directory.exists) {
        directory.delete();
      }
    });

  return { moveToCache, deleteCacheDirectory };
};
