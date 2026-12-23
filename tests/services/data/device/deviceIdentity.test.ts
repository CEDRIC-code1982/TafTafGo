import { err, ok, type Result } from 'neverthrow';

import { createDeviceIdentity } from '@/services/data/device';
import type { CryptoService } from '@/services/infra/crypto';
import type { SecureStoreError, SecureStoreService } from '@/services/infra/secureStore';
import { DomainErrorCode } from '@taftafgo/domain/types';

const UUID = '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d';

const createCryptoService = (): jest.Mocked<CryptoService> => ({
  randomHex: jest.fn(),
  randomUuid: jest.fn(() => ok(UUID)),
  installWebCrypto: jest.fn(),
});

/** A keychain holding the given secrets, which creates the missing ones on demand. */
const createSecureStore = (secrets: Map<string, string>): SecureStoreService => ({
  readOrCreateSecret: (key, createSecret): Result<string, SecureStoreError> => {
    const stored = secrets.get(key);
    if (stored !== undefined) {
      return ok(stored);
    }

    return createSecret().map((secret) => {
      secrets.set(key, secret);

      return secret;
    });
  },
});

describe('deviceIdentity', () => {
  it('draws a UUID on first use and keeps it in the keychain', () => {
    const secrets = new Map<string, string>();
    const cryptoService = createCryptoService();
    const deviceIdentity = createDeviceIdentity({
      cryptoService,
      secureStoreService: createSecureStore(secrets),
    });

    const first = deviceIdentity.getDeviceId();
    const second = deviceIdentity.getDeviceId();

    expect(first._unsafeUnwrap()).toBe(UUID);
    expect(second._unsafeUnwrap()).toBe(UUID);
    expect(secrets.get('device-id')).toBe(UUID);
    expect(cryptoService.randomUuid).toHaveBeenCalledTimes(1);
  });

  it('gives back the id already kept on the device', () => {
    const cryptoService = createCryptoService();
    const deviceIdentity = createDeviceIdentity({
      cryptoService,
      secureStoreService: createSecureStore(new Map([['device-id', 'kept-id']])),
    });

    expect(deviceIdentity.getDeviceId()._unsafeUnwrap()).toBe('kept-id');
    expect(cryptoService.randomUuid).not.toHaveBeenCalled();
  });

  it('reads an unreadable keychain as unexpected', () => {
    const deviceIdentity = createDeviceIdentity({
      cryptoService: createCryptoService(),
      secureStoreService: { readOrCreateSecret: () => err({ message: 'locked' }) },
    });

    expect(deviceIdentity.getDeviceId()._unsafeUnwrapErr()).toEqual({
      code: DomainErrorCode.UNEXPECTED,
    });
  });
});
