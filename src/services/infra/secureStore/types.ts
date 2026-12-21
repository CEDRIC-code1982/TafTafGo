import type { Result } from 'neverthrow';

export interface SecureStoreError {
  /** The text of the error the keychain or keystore raised. */
  message: string;
}

/** Small secrets kept in the iOS keychain or the Android keystore, never in a plain file. */
export interface SecureStoreService {
  /**
   * The secret stored under the key; on first call, the one createSecret gives, stored for
   * the next calls.
   */
  readOrCreateSecret: (
    key: string,
    createSecret: () => Result<string, SecureStoreError>,
  ) => Result<string, SecureStoreError>;
}
