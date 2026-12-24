import {
  CryptoDigestAlgorithm,
  digest,
  getRandomBytes,
  getRandomValues,
  randomUUID,
} from 'expo-crypto';
import { Result } from 'neverthrow';

import type { CryptoError, CryptoService, WebCryptoShape, WebCryptoTarget } from './types';

/**
 * The native algorithm for a Web Crypto digest name. Built on call, not on import, so that
 * a test mocking only part of the native module can still load this file.
 */
const findDigestAlgorithm = (name: string): CryptoDigestAlgorithm | undefined => {
  const algorithms: Record<string, CryptoDigestAlgorithm> = {
    'SHA-1': CryptoDigestAlgorithm.SHA1,
    'SHA-256': CryptoDigestAlgorithm.SHA256,
    'SHA-384': CryptoDigestAlgorithm.SHA384,
    'SHA-512': CryptoDigestAlgorithm.SHA512,
  };

  return algorithms[name];
};

const toCryptoError = (cause: unknown): CryptoError => ({
  message: cause instanceof Error ? cause.message : String(cause),
});

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * crypto.subtle.digest backed by the native module. It keeps the Web Crypto contract, a promise
 * that rejects on an unknown algorithm, because its callers are third-party libraries.
 */
const digestWithNativeModule = (
  algorithm: string | { name: string },
  data: BufferSource,
): Promise<ArrayBuffer> => {
  const name = (typeof algorithm === 'string' ? algorithm : algorithm.name).toUpperCase();
  const nativeAlgorithm = findDigestAlgorithm(name);
  if (nativeAlgorithm === undefined) {
    return Promise.reject(new Error(`Unsupported digest algorithm: ${name}`));
  }

  return digest(nativeAlgorithm, data);
};

const completeWebCrypto = (target: WebCryptoTarget): void => {
  const crypto: WebCryptoShape = target.crypto ?? {};
  if (typeof crypto.getRandomValues !== 'function') {
    crypto.getRandomValues = getRandomValues;
  }
  if (crypto.subtle === undefined) {
    crypto.subtle = {};
  }
  if (typeof crypto.subtle.digest !== 'function') {
    crypto.subtle.digest = digestWithNativeModule;
  }
  if (target.crypto === undefined) {
    target.crypto = crypto;
  }
};

/** Implements the crypto service with expo-crypto, the only file of the app that imports it. */
export const createCryptoService = (): CryptoService => {
  // The native random source throws when it is unavailable: no exception leaves this service.
  const randomHex = Result.fromThrowable(
    (byteCount: number): string => toHex(getRandomBytes(byteCount)),
    toCryptoError,
  );

  const randomUuid = Result.fromThrowable((): string => randomUUID(), toCryptoError);

  // Hermes has no Web Crypto API: without it, supabase-js builds its PKCE challenge with the
  // "plain" method and a Math.random verifier instead of SHA-256 over secure random bytes.
  // A frozen or read-only crypto object throws on assignment: that becomes an error too.
  const installWebCrypto = Result.fromThrowable(
    (target: WebCryptoTarget = globalThis): void => completeWebCrypto(target),
    toCryptoError,
  );

  return { randomHex, randomUuid, installWebCrypto };
};
