import {
  toGroupId,
  toMemberId,
  toOrganizationId,
  toTransferId,
  toTripId,
  toUserId,
} from '../../src/shared/ids';
import { DomainErrorCode } from '../../src/shared/types';

const ID_CONSTRUCTORS = [toGroupId, toMemberId, toOrganizationId, toTransferId, toTripId, toUserId];
const UUID = '7d3f0c2e-5b1a-4c8e-9f60-2a4b6c8d0e1f';

describe('identifier constructors', () => {
  it.each(ID_CONSTRUCTORS.map((toId) => [toId.name, toId]))(
    '%s keeps a non-empty identifier as is',
    (_, toId) => {
      expect(toId(UUID)._unsafeUnwrap()).toBe(UUID);
    },
  );

  it.each(['', ' ', ` ${UUID}`, `${UUID} `])('refuses the identifier %p', (value) => {
    for (const toId of ID_CONSTRUCTORS) {
      expect(toId(value)._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
    }
  });
});
