import type { Result } from 'neverthrow';

export interface CryptoError {
  /** The text of the error the native crypto module raised. */
  message: string;
}

/** The part of the Web Crypto API that libraries look for on the global object. */
export interface WebCryptoShape {
  getRandomValues?: unknown;
  subtle?: { digest?: unknown };
}

/** An object that may carry the Web Crypto API: globalThis in the app, a plain object in tests. */
export interface WebCryptoTarget {
  crypto?: WebCryptoShape;
}

/** Cryptographic primitives of the device. */
export interface CryptoService {
  /** byteCount bytes from the secure random source, written as 2 × byteCount hex digits. */
  randomHex: (byteCount: number) => Result<string, CryptoError>;
  /** A version 4 UUID drawn from the secure random source. */
  randomUuid: () => Result<string, CryptoError>;
  /**
   * Adds crypto.getRandomValues and crypto.subtle.digest to the target when they are missing,
   * backed by the native module; whatever the target already has is kept.
   */
  installWebCrypto: (target?: WebCryptoTarget) => Result<void, CryptoError>;
}
