import * as SecureStore from 'expo-secure-store';
import { ok, Result } from 'neverthrow';

import type { SecureStoreError, SecureStoreService } from './types';

// Readable once the device has been unlocked after a restart, so from the background too;
// never copied to another device by a backup.
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const toSecureStoreError = (cause: unknown): SecureStoreError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

/** Implements the secure store with expo-secure-store, the only file of the app that imports it. */
export const createSecureStoreService = (): SecureStoreService => {
  // The native store throws when the keychain is unavailable: no exception leaves this service.
  const readSecret = Result.fromThrowable(
    (key: string): string | null => SecureStore.getItem(key, OPTIONS),
    toSecureStoreError,
  );

  const writeSecret = Result.fromThrowable((key: string, value: string): void => {
    SecureStore.setItem(key, value, OPTIONS);
  }, toSecureStoreError);

  const readOrCreateSecret = (
    key: string,
    createSecret: () => Result<string, SecureStoreError>,
  ): Result<string, SecureStoreError> =>
    readSecret(key).andThen((stored) => {
      if (stored !== null) {
        return ok(stored);
      }

      return createSecret().andThen((secret) => writeSecret(key, secret).map(() => secret));
    });

  return { readOrCreateSecret };
};
