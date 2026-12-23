import {
  toCodeCharacters,
  toGroupErrorMessage,
  toPreviewContent,
} from '@/features/onboarding/screens/JoinGroupScreen/helper';
import { FR } from '@/locales';
import { DomainErrorCode, GroupErrorCode } from '@taftafgo/domain/types';

describe('toCodeCharacters', () => {
  it('keeps capitals and digits only, eight at most', () => {
    expect(toCodeCharacters('k7qm-4xrp ')).toBe('K7QM4XRP');
    expect(toCodeCharacters('K7QM 4XRP ZZ')).toBe('K7QM4XRP');
    expect(toCodeCharacters('k7')).toBe('K7');
  });
});

describe('toPreviewContent', () => {
  it('gives the initials of the first names and counts the others', () => {
    const content = toPreviewContent({
      name: 'Covoit’ du bureau',
      memberCount: 5,
      firstNames: ['léa', 'Élodie', 'Marc'],
    });

    expect(content).toEqual({
      name: 'Covoit’ du bureau',
      initials: ['L', 'É', 'M'],
      membersLabel: 'léa, Élodie, Marc et 2 autres',
    });
  });

  it('never counts fewer than zero others', () => {
    const content = toPreviewContent({ name: 'Duo', memberCount: 1, firstNames: ['Léa', 'Marc'] });

    expect(content.membersLabel).toBe('Léa, Marc');
  });
});

describe('toGroupErrorMessage', () => {
  it('says nothing without an error', () => {
    expect(toGroupErrorMessage(null)).toBeUndefined();
  });

  it('gives a message for each reason', () => {
    expect(toGroupErrorMessage({ code: GroupErrorCode.INVALID_CODE })).toBe(
      FR.joinGroup.invalidCode,
    );
    expect(toGroupErrorMessage({ code: GroupErrorCode.ALREADY_MEMBER })).toBe(
      FR.joinGroup.alreadyMember,
    );
    expect(toGroupErrorMessage({ code: DomainErrorCode.GROUP_FULL })).toBe(FR.joinGroup.groupFull);
    expect(toGroupErrorMessage({ code: DomainErrorCode.OFFLINE })).toBe(FR.joinGroup.offline);
    expect(toGroupErrorMessage({ code: DomainErrorCode.UNEXPECTED })).toBe(FR.joinGroup.unexpected);
  });

  it('rounds the wait after too many codes up to the minute', () => {
    expect(
      toGroupErrorMessage({ code: GroupErrorCode.TOO_MANY_ATTEMPTS, retryAfterSeconds: 61 }),
    ).toBe(FR.joinGroup.tooManyAttempts(2));
    expect(
      toGroupErrorMessage({ code: GroupErrorCode.TOO_MANY_ATTEMPTS, retryAfterSeconds: 0 }),
    ).toBe(FR.joinGroup.tooManyAttempts(1));
    expect(toGroupErrorMessage({ code: GroupErrorCode.TOO_MANY_ATTEMPTS })).toBe(
      FR.joinGroup.tooManyAttempts(1),
    );
  });
});
