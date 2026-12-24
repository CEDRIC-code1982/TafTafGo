import { digest, getRandomBytes, getRandomValues, randomUUID } from 'expo-crypto';

import { createCryptoService, type WebCryptoTarget } from '@/services/infra/crypto';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: {
    SHA1: 'SHA-1',
    SHA256: 'SHA-256',
    SHA384: 'SHA-384',
    SHA512: 'SHA-512',
  },
  digest: jest.fn(),
  getRandomBytes: jest.fn(),
  getRandomValues: jest.fn(),
  randomUUID: jest.fn(),
}));

const mockDigest = digest as jest.Mock;
const mockGetRandomBytes = getRandomBytes as jest.Mock;
const mockRandomUuid = randomUUID as jest.Mock;

/** The digest function the service installed on a target, called the way supabase-js does. */
const callInstalledDigest = (
  target: WebCryptoTarget,
  algorithm: string | { name: string },
): Promise<unknown> => {
  const installedDigest = target.crypto?.subtle?.digest;
  if (typeof installedDigest !== 'function') {
    throw new Error('no digest installed');
  }

  return installedDigest(algorithm, new Uint8Array([1, 2, 3]));
};

describe('createCryptoService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('randomHex', () => {
    it('writes the random bytes as two hex digits each', () => {
      mockGetRandomBytes.mockReturnValue(new Uint8Array([0, 15, 171, 255]));

      const hex = createCryptoService().randomHex(4);

      expect(hex._unsafeUnwrap()).toBe('000fabff');
      expect(mockGetRandomBytes).toHaveBeenCalledWith(4);
    });

    it('turns a random source that fails into an error', () => {
      mockGetRandomBytes.mockImplementation(() => {
        throw new Error('no random source');
      });

      expect(createCryptoService().randomHex(16)._unsafeUnwrapErr()).toEqual({
        message: 'no random source',
      });
    });
  });

  describe('randomUuid', () => {
    it('gives the UUID of the native module', () => {
      mockRandomUuid.mockReturnValue('7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d');

      expect(createCryptoService().randomUuid()._unsafeUnwrap()).toBe(
        '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d',
      );
    });

    it('turns a random source that fails into an error', () => {
      mockRandomUuid.mockImplementation(() => {
        throw new Error('no random source');
      });

      expect(createCryptoService().randomUuid()._unsafeUnwrapErr()).toEqual({
        message: 'no random source',
      });
    });
  });

  describe('installWebCrypto', () => {
    it('gives a target without crypto the native random source and digest', () => {
      const target: WebCryptoTarget = {};

      const installed = createCryptoService().installWebCrypto(target);

      expect(installed.isOk()).toBe(true);
      expect(target.crypto?.getRandomValues).toBe(getRandomValues);
      expect(typeof target.crypto?.subtle?.digest).toBe('function');
    });

    it('computes a SHA-256 digest with the native module', async () => {
      const hash = new ArrayBuffer(32);
      mockDigest.mockResolvedValue(hash);
      const target: WebCryptoTarget = {};
      createCryptoService().installWebCrypto(target);

      await expect(callInstalledDigest(target, 'SHA-256')).resolves.toBe(hash);
      expect(mockDigest).toHaveBeenCalledWith('SHA-256', new Uint8Array([1, 2, 3]));
    });

    it('reads the algorithm name from an object, whatever its case', async () => {
      mockDigest.mockResolvedValue(new ArrayBuffer(64));
      const target: WebCryptoTarget = {};
      createCryptoService().installWebCrypto(target);

      await callInstalledDigest(target, { name: 'sha-512' });

      expect(mockDigest).toHaveBeenCalledWith('SHA-512', expect.any(Uint8Array));
    });

    it('rejects an algorithm the Web Crypto API does not hash with', async () => {
      const target: WebCryptoTarget = {};
      createCryptoService().installWebCrypto(target);

      await expect(callInstalledDigest(target, 'MD5')).rejects.toThrow(
        'Unsupported digest algorithm: MD5',
      );
      expect(mockDigest).not.toHaveBeenCalled();
    });

    it('keeps what the target already has', () => {
      const existingRandomValues = jest.fn();
      const existingDigest = jest.fn();
      const crypto = { getRandomValues: existingRandomValues, subtle: { digest: existingDigest } };
      const target: WebCryptoTarget = { crypto };

      createCryptoService().installWebCrypto(target);

      expect(target.crypto).toBe(crypto);
      expect(crypto.getRandomValues).toBe(existingRandomValues);
      expect(crypto.subtle.digest).toBe(existingDigest);
    });

    it('completes a crypto object that has no subtle API', () => {
      const existingRandomValues = jest.fn();
      const target: WebCryptoTarget = { crypto: { getRandomValues: existingRandomValues } };

      createCryptoService().installWebCrypto(target);

      expect(target.crypto?.getRandomValues).toBe(existingRandomValues);
      expect(typeof target.crypto?.subtle?.digest).toBe('function');
    });

    it('turns a read-only crypto object into an error', () => {
      const target: WebCryptoTarget = { crypto: Object.freeze({}) };

      const installed = createCryptoService().installWebCrypto(target);

      expect(installed._unsafeUnwrapErr().message).toEqual(expect.any(String));
    });

    it('completes the global object when no target is given', () => {
      const installed = createCryptoService().installWebCrypto();

      expect(installed.isOk()).toBe(true);
      expect(typeof globalThis.crypto.subtle.digest).toBe('function');
    });
  });
});
