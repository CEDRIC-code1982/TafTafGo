import { getRandomBytes } from 'expo-crypto';

import { createCryptoService } from '@/services/infra/crypto';

jest.mock('expo-crypto', () => ({ getRandomBytes: jest.fn() }));

const mockGetRandomBytes = getRandomBytes as jest.Mock;

describe('createCryptoService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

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
