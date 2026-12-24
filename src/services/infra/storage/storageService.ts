import { ok, Result } from 'neverthrow';
import { createMMKV, type MMKV } from 'react-native-mmkv';

import type { StorageError, StorageService, StorageServiceParams } from './types';

const toStorageError = (cause: unknown): StorageError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

/**
 * Implements a key-value store with MMKV, the only file of the app that imports it.
 * The native store is opened on first use, so that creating the service costs nothing.
 */
export const createStorageService = (params: StorageServiceParams): StorageService => {
  let store: MMKV | null = null;

  // MMKV throws when the native store cannot be opened or written (disk full,
  // corrupted file): no exception leaves this service.
  const createStore = Result.fromThrowable((encryptionKey?: string): MMKV => {
    const options =
      encryptionKey === undefined
        ? { id: params.id }
        : { id: params.id, encryptionKey, encryptionType: 'AES-256' as const };

    return createMMKV(options);
  }, toStorageError);

  // An encrypted store whose key cannot be read is not opened at all: it never falls back to
  // writing in clear.
  const openStore = (): Result<MMKV, StorageError> => {
    if (store !== null) {
      return ok(store);
    }
    const readEncryptionKey = params.readEncryptionKey;
    const opened =
      readEncryptionKey === undefined
        ? createStore()
        : readEncryptionKey().andThen((encryptionKey) => createStore(encryptionKey));

    return opened.map((created) => {
      store = created;

      return created;
    });
  };

  const readString = (key: string): Result<string | null, StorageError> =>
    openStore().andThen(
      Result.fromThrowable((opened: MMKV) => opened.getString(key) ?? null, toStorageError),
    );

  const writeString = (key: string, value: string): Result<void, StorageError> =>
    openStore().andThen(
      Result.fromThrowable((opened: MMKV) => {
        opened.set(key, value);
      }, toStorageError),
    );

  const remove = (key: string): Result<void, StorageError> =>
    openStore().andThen(
      Result.fromThrowable((opened: MMKV) => {
        opened.remove(key);
      }, toStorageError),
    );

  return { readString, writeString, remove };
};
