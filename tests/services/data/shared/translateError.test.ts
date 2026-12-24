import { translateError } from '@/services/data/shared/translateError';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import { DomainErrorCode, GroupErrorCode } from '@taftafgo/domain/types';

const raised = (message: string) => ({
  kind: SupabaseErrorKind.DATABASE,
  code: 'P0001',
  message,
});

describe('translateError', () => {
  it('reads a network error as offline', () => {
    expect(translateError({ kind: SupabaseErrorKind.NETWORK, message: 'aborted' })).toEqual({
      code: DomainErrorCode.OFFLINE,
    });
  });

  it.each([
    ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
    ['NOT_ADMIN', DomainErrorCode.FORBIDDEN],
    ['GROUP_FULL', DomainErrorCode.GROUP_FULL],
    ['TRIP_FULL', DomainErrorCode.TRIP_FULL],
  ])('translates the common server code %s', (serverCode, domainCode) => {
    expect(translateError(raised(serverCode))).toEqual({ code: domainCode });
  });

  it('translates the codes of the calling domain', () => {
    const serverErrors = new Map([['ALREADY_MEMBER', GroupErrorCode.ALREADY_MEMBER]]);

    expect(translateError(raised('ALREADY_MEMBER'), serverErrors)).toEqual({
      code: GroupErrorCode.ALREADY_MEMBER,
    });
  });

  it('reads a refused access as forbidden', () => {
    const error = { kind: SupabaseErrorKind.DATABASE, code: '42501', message: 'denied' };

    expect(translateError(error)).toEqual({ code: DomainErrorCode.FORBIDDEN });
  });

  it.each([
    ['an unknown raised code', raised('INVALID_DEVICE')],
    ['a raised code inherited from Object', raised('constructor')],
    ['another database error', { kind: SupabaseErrorKind.DATABASE, code: '22P02', message: 'x' }],
    ['a database error without a code', { kind: SupabaseErrorKind.DATABASE, message: 'x' }],
  ])('reads %s as unexpected', (_label, error) => {
    expect(translateError(error)).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });
});
