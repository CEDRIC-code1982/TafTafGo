import { err, ok, type Result } from 'neverthrow';

import { DomainErrorCode, type DomainError, type Money } from './types';

/** Creates an amount from a number of cents: refuses decimals, negatives and unsafe integers. */
export const toMoney = (cents: number): Result<Money, DomainError> => {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    return err({ code: DomainErrorCode.INVALID_INPUT });
  }

  return ok(cents as Money);
};
