import { Result } from 'neverthrow';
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

  const openStore = (): MMKV => {
    store = store ?? createMMKV({ id: params.id });

    return store;
  };

  // MMKV throws when the native store cannot be opened or written (disk full,
  // corrupted file): no exception leaves this service.
  const readString = Result.fromThrowable(
    (key: string): string | null => openStore().getString(key) ?? null,
    toStorageError,
  );

  const writeString = Result.fromThrowable((key: string, value: string): void => {
    openStore().set(key, value);
  }, toStorageError);

  const remove = Result.fromThrowable((key: string): void => {
    openStore().remove(key);
  }, toStorageError);

  return { readString, writeString, remove };
};
