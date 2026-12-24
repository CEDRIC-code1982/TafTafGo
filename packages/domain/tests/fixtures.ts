import { toGroupId, toMemberId, toTransferId } from '../src/shared/ids';
import { toLocalDate } from '../src/shared/localDate';
import { toMoney } from '../src/shared/money';

/** Test shorthands: create a valid value, failing the test on an invalid one. */
export const money = (cents: number) => toMoney(cents)._unsafeUnwrap();
export const memberId = (value: string) => toMemberId(value)._unsafeUnwrap();
export const groupId = (value: string) => toGroupId(value)._unsafeUnwrap();
export const transferId = (value: string) => toTransferId(value)._unsafeUnwrap();
export const localDate = (value: string) => toLocalDate(value)._unsafeUnwrap();
