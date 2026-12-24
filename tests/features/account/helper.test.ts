import { toAccountErrorMessage } from '@/features/account/helper';
import { FR } from '@/locales';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('toAccountErrorMessage', () => {
  it('says nothing without an error', () => {
    expect(toAccountErrorMessage(null)).toBeNull();
  });

  it('tells a missing network apart', () => {
    expect(toAccountErrorMessage({ code: DomainErrorCode.OFFLINE })).toBe(FR.account.offline);
  });

  it('keeps one message for the rest', () => {
    expect(toAccountErrorMessage({ code: DomainErrorCode.UNEXPECTED })).toBe(FR.account.unexpected);
  });
});
