import type { Result } from 'neverthrow';

export interface CryptoError {
  /** The text of the error the native random source raised. */
  message: string;
}

/** Cryptographic primitives of the device. */
export interface CryptoService {
  /** byteCount bytes from the secure random source, written as 2 × byteCount hex digits. */
  randomHex: (byteCount: number) => Result<string, CryptoError>;
}
