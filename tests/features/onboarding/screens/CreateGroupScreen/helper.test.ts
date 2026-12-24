import {
  CREATE_GROUP_FORM_SCHEMA,
  toCreateErrorMessage,
} from '@/features/onboarding/screens/CreateGroupScreen/helper';
import { FR } from '@/locales';
import { DomainErrorCode, GroupErrorCode } from '@taftafgo/domain/types';

describe('CREATE_GROUP_FORM_SCHEMA', () => {
  it('keeps the name without its surrounding spaces', () => {
    expect(CREATE_GROUP_FORM_SCHEMA.parse({ name: ' Les Lève-tôt  ' })).toEqual({
      name: 'Les Lève-tôt',
    });
  });

  it('asks for a name when there is none', () => {
    const result = CREATE_GROUP_FORM_SCHEMA.safeParse({ name: ' ' });

    expect(result.error?.issues[0]?.message).toBe(FR.createGroup.required);
  });

  it('refuses a name of more than 80 characters', () => {
    const result = CREATE_GROUP_FORM_SCHEMA.safeParse({ name: 'G'.repeat(81) });

    expect(result.error?.issues[0]?.message).toBe(FR.createGroup.tooLong(80));
  });
});

describe('toCreateErrorMessage', () => {
  it('says nothing without an error', () => {
    expect(toCreateErrorMessage(null)).toBeUndefined();
  });

  it('gives a message for each reason', () => {
    expect(toCreateErrorMessage({ code: GroupErrorCode.INVALID_GROUP_NAME })).toBe(
      FR.createGroup.invalid,
    );
    expect(toCreateErrorMessage({ code: GroupErrorCode.GROUP_LIMIT_REACHED })).toBe(
      FR.createGroup.limitReached,
    );
    expect(toCreateErrorMessage({ code: DomainErrorCode.OFFLINE })).toBe(FR.createGroup.offline);
    expect(toCreateErrorMessage({ code: DomainErrorCode.UNEXPECTED })).toBe(
      FR.createGroup.unexpected,
    );
  });
});
