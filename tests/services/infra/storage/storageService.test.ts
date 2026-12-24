import { err, ok } from 'neverthrow';

import { createStorageService } from '@/services/infra/storage';

const mockCreateMMKV = jest.fn();

jest.mock('react-native-mmkv', () => ({
  createMMKV: (...args: unknown[]) => mockCreateMMKV(...args),
}));

/** A native store kept in memory, with the part of the MMKV API the service uses. */
const createFakeMMKV = () => {
  const values = new Map<string, string>();

  return {
    getString: (key: string) => values.get(key),
    set: (key: string, value: string) => {
      values.set(key, value);
    },
    remove: (key: string) => values.delete(key),
  };
};

const createFailingMMKV = () => {
  const fail = () => {
    throw new Error('disk full');
  };

  return { getString: fail, set: fail, remove: fail };
};

describe('createStorageService', () => {
  beforeEach(() => {
    mockCreateMMKV.mockReset();
  });

  it('opens the native store on first use only', () => {
    mockCreateMMKV.mockReturnValue(createFakeMMKV());
    const storage = createStorageService({ id: 'query-cache' });

    expect(mockCreateMMKV).not.toHaveBeenCalled();

    storage.readString('a');
    storage.writeString('a', '1');

    expect(mockCreateMMKV).toHaveBeenCalledTimes(1);
    expect(mockCreateMMKV).toHaveBeenCalledWith({ id: 'query-cache' });
  });

  it('reads back what it wrote', () => {
    mockCreateMMKV.mockReturnValue(createFakeMMKV());
    const storage = createStorageService({ id: 'query-cache' });

    expect(storage.writeString('a', 'value').isOk()).toBe(true);
    expect(storage.readString('a')._unsafeUnwrap()).toBe('value');
  });

  it('reads null for a key with no value', () => {
    mockCreateMMKV.mockReturnValue(createFakeMMKV());
    const storage = createStorageService({ id: 'query-cache' });

    expect(storage.readString('missing')._unsafeUnwrap()).toBeNull();
  });

  it('reads null once the value is removed', () => {
    mockCreateMMKV.mockReturnValue(createFakeMMKV());
    const storage = createStorageService({ id: 'query-cache' });
    storage.writeString('a', 'value');

    expect(storage.remove('a').isOk()).toBe(true);
    expect(storage.readString('a')._unsafeUnwrap()).toBeNull();
  });

  it('turns a native failure into an error instead of throwing', () => {
    mockCreateMMKV.mockReturnValue(createFailingMMKV());
    const storage = createStorageService({ id: 'query-cache' });

    expect(storage.readString('a')._unsafeUnwrapErr()).toEqual({ message: 'disk full' });
    expect(storage.writeString('a', 'value')._unsafeUnwrapErr()).toEqual({ message: 'disk full' });
    expect(storage.remove('a')._unsafeUnwrapErr()).toEqual({ message: 'disk full' });
  });

  it('opens an encrypted store with the key it is given, read once', () => {
    mockCreateMMKV.mockReturnValue(createFakeMMKV());
    const readEncryptionKey = jest.fn(() => ok('k'.repeat(32)));
    const storage = createStorageService({ id: 'query-cache', readEncryptionKey });

    storage.writeString('a', 'value');
    storage.readString('a');

    expect(readEncryptionKey).toHaveBeenCalledTimes(1);
    expect(mockCreateMMKV).toHaveBeenCalledWith({
      id: 'query-cache',
      encryptionKey: 'k'.repeat(32),
      encryptionType: 'AES-256',
    });
  });

  it('never opens an encrypted store in clear when its key cannot be read', () => {
    const storage = createStorageService({
      id: 'query-cache',
      readEncryptionKey: () => err({ message: 'keychain locked' }),
    });

    expect(storage.writeString('a', 'value')._unsafeUnwrapErr()).toEqual({
      message: 'keychain locked',
    });
    expect(mockCreateMMKV).not.toHaveBeenCalled();
  });

  it('turns a store that cannot be opened into an error', () => {
    mockCreateMMKV.mockImplementation(() => {
      throw 'no native module';
    });
    const storage = createStorageService({ id: 'query-cache' });

    expect(storage.readString('a')._unsafeUnwrapErr()).toEqual({ message: 'no native module' });
  });
});
