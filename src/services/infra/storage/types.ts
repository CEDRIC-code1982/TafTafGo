import type { Result } from 'neverthrow';

export interface StorageServiceParams {
  /** Name of the store on the device: two services with different ids never share a key. */
  id: string;
  /**
   * Gives the AES-256 key of the store, 32 bytes long: when set, the store is encrypted on
   * disk. Read once, at first use.
   */
  readEncryptionKey?: () => Result<string, StorageError>;
}

export interface StorageError {
  /** The text of the error the native store raised. */
  message: string;
}

/** Generic key-value store on the device: knows nothing of what the values mean. */
export interface StorageService {
  /** The value stored under the key, or null when there is none. */
  readString: (key: string) => Result<string | null, StorageError>;
  writeString: (key: string, value: string) => Result<void, StorageError>;
  remove: (key: string) => Result<void, StorageError>;
}
