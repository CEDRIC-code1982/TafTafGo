import { normalizeFirstName } from '../../src/profile/helper';
import { MAX_FIRST_NAME_LENGTH, ProfileErrorCode } from '../../src/profile/types';

describe('normalizeFirstName', () => {
  it('trims the first name', () => {
    expect(normalizeFirstName('  Zoë ')._unsafeUnwrap()).toBe('Zoë');
  });

  it('refuses an empty or blank first name', () => {
    expect(normalizeFirstName('   ')._unsafeUnwrapErr()).toEqual({
      code: ProfileErrorCode.INVALID_FIRST_NAME,
    });
  });

  it('accepts the longest first name, counted in characters', () => {
    const longest = '🙂'.repeat(MAX_FIRST_NAME_LENGTH);

    expect(normalizeFirstName(longest)._unsafeUnwrap()).toBe(longest);
  });

  it('refuses a first name one character too long', () => {
    expect(normalizeFirstName('a'.repeat(MAX_FIRST_NAME_LENGTH + 1)).isErr()).toBe(true);
  });
});
