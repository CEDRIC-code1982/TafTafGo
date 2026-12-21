import { getItem, setItem } from 'expo-secure-store';
import { err, ok } from 'neverthrow';

import { createSecureStoreService } from '@/services/infra/secureStore';

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'after-first-unlock-this-device-only',
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

const mockGetItem = getItem as jest.Mock;
const mockSetItem = setItem as jest.Mock;

const KEYCHAIN_OPTIONS = { keychainAccessible: 'after-first-unlock-this-device-only' };

describe('createSecureStoreService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('gives the stored secret without creating a new one', () => {
    mockGetItem.mockReturnValue('stored');
    const createSecret = jest.fn(() => ok('new'));

    const secret = createSecureStoreService().readOrCreateSecret('key', createSecret);

    expect(secret._unsafeUnwrap()).toBe('stored');
    expect(mockGetItem).toHaveBeenCalledWith('key', KEYCHAIN_OPTIONS);
    expect(createSecret).not.toHaveBeenCalled();
    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it('creates and stores the secret when there is none yet', () => {
    mockGetItem.mockReturnValue(null);

    const secret = createSecureStoreService().readOrCreateSecret('key', () => ok('new'));

    expect(secret._unsafeUnwrap()).toBe('new');
    expect(mockSetItem).toHaveBeenCalledWith('key', 'new', KEYCHAIN_OPTIONS);
  });

  it('stores nothing when the secret cannot be created', () => {
    mockGetItem.mockReturnValue(null);

    const secret = createSecureStoreService().readOrCreateSecret('key', () =>
      err({ message: 'no random source' }),
    );

    expect(secret._unsafeUnwrapErr()).toEqual({ message: 'no random source' });
    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it('turns a keychain that cannot be read into an error', () => {
    mockGetItem.mockImplementation(() => {
      throw new Error('keychain locked');
    });

    const secret = createSecureStoreService().readOrCreateSecret('key', () => ok('new'));

    expect(secret._unsafeUnwrapErr()).toEqual({ message: 'keychain locked' });
  });

  it('turns a keychain that cannot be written into an error', () => {
    mockGetItem.mockReturnValue(null);
    mockSetItem.mockImplementation(() => {
      throw 'write refused';
    });

    const secret = createSecureStoreService().readOrCreateSecret('key', () => ok('new'));

    expect(secret._unsafeUnwrapErr()).toEqual({ message: 'write refused' });
  });
});
