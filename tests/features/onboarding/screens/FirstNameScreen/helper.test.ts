import { SUPPORT_EMAIL } from '@/core/webPages';
import {
  FIRST_NAME_FORM_SCHEMA,
  toSaveErrorMessage,
} from '@/features/onboarding/screens/FirstNameScreen/helper';
import { FR } from '@/locales';
import { DomainErrorCode, ProfileErrorCode } from '@taftafgo/domain/types';

describe('FIRST_NAME_FORM_SCHEMA', () => {
  it('keeps the first name without its surrounding spaces', () => {
    expect(FIRST_NAME_FORM_SCHEMA.parse({ firstName: '  Léa ' })).toEqual({ firstName: 'Léa' });
  });

  it('asks for a first name when there is none', () => {
    const result = FIRST_NAME_FORM_SCHEMA.safeParse({ firstName: '   ' });

    expect(result.error?.issues[0]?.message).toBe(FR.firstName.required);
  });

  it('refuses a first name of more than 40 characters', () => {
    const result = FIRST_NAME_FORM_SCHEMA.safeParse({ firstName: 'L'.repeat(41) });

    expect(result.error?.issues[0]?.message).toBe(FR.firstName.tooLong(40));
  });
});

describe('toSaveErrorMessage', () => {
  it('says nothing without an error', () => {
    expect(toSaveErrorMessage(null)).toBeUndefined();
  });

  it('gives a message for each reason', () => {
    expect(toSaveErrorMessage({ code: ProfileErrorCode.INVALID_FIRST_NAME })).toBe(
      FR.firstName.invalid(SUPPORT_EMAIL),
    );
    expect(toSaveErrorMessage({ code: DomainErrorCode.OFFLINE })).toBe(FR.firstName.offline);
    expect(toSaveErrorMessage({ code: DomainErrorCode.UNEXPECTED })).toBe(FR.firstName.unexpected);
  });
});
