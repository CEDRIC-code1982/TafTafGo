import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { ResultAsync } from 'neverthrow';
import { Platform } from 'react-native';

import type { SharingError, SharingService } from './types';

const toSharingError = (cause: unknown): SharingError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

/** Implements the share sheet with expo-sharing, the only file of the app that imports it. */
export const createSharingService = (): SharingService => {
  // The phone may refuse: no exception leaves this service, not even one thrown before the promise
  // exists. A build without the native module is another matter: importing expo-sharing throws
  // there, so the app needs a build made with it.
  const attempt = <T>(call: () => Promise<T>): ResultAsync<T, SharingError> =>
    ResultAsync.fromPromise(
      Promise.resolve().then(() => call()),
      toSharingError,
    );

  const isAvailable: SharingService['isAvailable'] = () => attempt(() => isAvailableAsync());

  // iOS answers once the sheet is closed and the file handed over. Android answers when the
  // chooser returns, possibly before the chosen app has read the file.
  const shareFile: SharingService['shareFile'] = ({ uri, mimeType, uniformType, title }) =>
    attempt(() => shareAsync(uri, { mimeType, UTI: uniformType, dialogTitle: title })).map(() => ({
      isFileReleased: Platform.OS === 'ios',
    }));

  return { isAvailable, shareFile };
};
