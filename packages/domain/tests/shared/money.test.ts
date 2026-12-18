import { toMoney } from '../../src/shared/money';
import { DomainErrorCode } from '../../src/shared/types';

describe('toMoney', () => {
  it.each([0, 1, 800, Number.MAX_SAFE_INTEGER])('accepts %p cents', (cents) => {
    expect(toMoney(cents)._unsafeUnwrap()).toBe(cents);
  });

  it.each([-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'refuses %p, which is not a whole and non-negative number of cents',
    (cents) => {
      expect(toMoney(cents)._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
    },
  );
});
