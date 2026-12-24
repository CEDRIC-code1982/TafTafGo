import type { CryptoService } from '../../infra/crypto';
import type { SecureStoreService } from '../../infra/secureStore';
import { DomainErrorCode, type DeviceIdentity } from '@taftafgo/domain/types';

/** Name, in the keychain, of the id of this device. */
const DEVICE_ID_KEY_NAME = 'device-id';

export interface DeviceIdentityParams {
  cryptoService: CryptoService;
  secureStoreService: SecureStoreService;
}

/**
 * Implements DeviceIdentity: a UUID drawn on first use and kept in the keychain, so that it
 * survives a reinstall on iOS and stays the same for every account signed in on the device.
 */
export const createDeviceIdentity = (params: DeviceIdentityParams): DeviceIdentity => {
  const getDeviceId: DeviceIdentity['getDeviceId'] = () =>
    params.secureStoreService
      .readOrCreateSecret(DEVICE_ID_KEY_NAME, () => params.cryptoService.randomUuid())
      .mapErr(() => ({ code: DomainErrorCode.UNEXPECTED }));

  return { getDeviceId };
};
