import type { ResultAsync } from 'neverthrow';

export interface FileSystemError {
  /** The text of the error the native module raised. */
  message: string;
}

export interface MoveToCacheRequest {
  /** Address of the file to move. */
  uri: string;
  /** Folder of the cache it goes to, created when it is missing. */
  directoryName: string;
  /** Its new name, extension included. A file that already has it is replaced. */
  fileName: string;
}

/** Generic access to the cache of the app: knows nothing of what the files hold. */
export interface FileSystemService {
  /** Moves a file into a folder of the cache and gives its new address. */
  moveToCache: (request: MoveToCacheRequest) => ResultAsync<string, FileSystemError>;
  /** Deletes a folder of the cache with all its files; a success when there is none. */
  deleteCacheDirectory: (directoryName: string) => ResultAsync<void, FileSystemError>;
}
