import { AuthError } from '@supabase/supabase-js';
import { err, ok, type Result } from 'neverthrow';

import { SupabaseErrorKind } from '@/services/infra/supabase';
import { toAuthFailure, toAuthStorage } from '@/services/infra/supabase/helper';

describe('toAuthFailure', () => {
  it('keeps the message of an error without code', () => {
    expect(toAuthFailure(new AuthError('Unknown'))).toEqual({
      kind: SupabaseErrorKind.DATABASE,
      message: 'Unknown',
    });
  });
});

describe('toAuthStorage', () => {
  const createStorage = () => ({
    readString: jest.fn<Result<string | null, unknown>, [string]>(() => ok('value')),
    writeString: jest.fn<Result<void, unknown>, [string, string]>(() => ok(undefined)),
    remove: jest.fn<Result<void, unknown>, [string]>(() => ok(undefined)),
  });

  it('reads, writes and removes through the storage', () => {
    const storage = createStorage();
    const authStorage = toAuthStorage(storage);

    expect(authStorage.getItem('key')).toBe('value');
    authStorage.setItem('key', 'other');
    authStorage.removeItem('key');

    expect(storage.writeString).toHaveBeenCalledWith('key', 'other');
    expect(storage.remove).toHaveBeenCalledWith('key');
  });

  it('reads an unreadable value as absent and ignores a failed write', () => {
    const storage = createStorage();
    storage.readString.mockReturnValue(err('locked'));
    storage.writeString.mockReturnValue(err('full'));
    const authStorage = toAuthStorage(storage);

    expect(authStorage.getItem('key')).toBeNull();
    expect(() => authStorage.setItem('key', 'other')).not.toThrow();
  });
});
