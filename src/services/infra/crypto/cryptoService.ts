import { getRandomBytes } from 'expo-crypto';
import { Result } from 'neverthrow';

import type { CryptoError, CryptoService } from './types';

const toCryptoError = (cause: unknown): CryptoError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Implements the crypto service with expo-crypto, the only file of the app that imports it. */
export const createCryptoService = (): CryptoService => {
  // The native random source throws when it is unavailable: no exception leaves this service.
  const randomHex = Result.fromThrowable(
    (byteCount: number): string => toHex(getRandomBytes(byteCount)),
    toCryptoError,
  );

  return { randomHex };
};
