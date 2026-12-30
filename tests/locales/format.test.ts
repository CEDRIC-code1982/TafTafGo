import { aLocalDate } from '../utils/fakeServices';
import { aMonth } from '../utils/settlementFixtures';
import { aMoney } from '../utils/tripFixtures';
import {
  formatClosingDay,
  formatDate,
  formatDayLabel,
  formatDayNumber,
  formatDayRange,
  formatInvitationCode,
  formatMoney,
  formatMonth,
  formatMonthAndYear,
  formatMonthLabel,
  formatNames,
  formatNumericDate,
  formatOfMonth,
  formatSignedMoney,
  formatTime,
} from '@/locales';
import { BalanceDirection } from '@taftafgo/domain/types';

describe('formatSignedMoney', () => {
  it('puts a real minus before what the user owes, a plus before what they are owed', () => {
    expect(formatSignedMoney(aMoney(267), BalanceDirection.OWES)).toBe('\u22122,67\u00a0€');
    expect(formatSignedMoney(aMoney(534), BalanceDirection.IS_OWED)).toBe('+5,34\u00a0€');
  });

  it('leaves zero without any sign', () => {
    expect(formatSignedMoney(aMoney(0), BalanceDirection.EVEN)).toBe('0,00\u00a0€');
    expect(formatSignedMoney(aMoney(0), BalanceDirection.OWES)).toBe('0,00\u00a0€');
  });
});

describe('formatOfMonth', () => {
  it('introduces a month in a sentence', () => {
    expect(formatOfMonth(aMonth('2026-11-01'))).toBe('de novembre');
  });

  it('elides before a vowel', () => {
    expect(formatOfMonth(aMonth('2027-04-01'))).toBe('d’avril');
    expect(formatOfMonth(aMonth('2027-08-01'))).toBe('d’août');
    expect(formatOfMonth(aMonth('2027-10-01'))).toBe('d’octobre');
  });

  it('adds the year of a month of another year', () => {
    const today = aLocalDate('2026-12-18');

    expect(formatOfMonth(aMonth('2025-11-01'), today)).toBe('de novembre 2025');
    expect(formatOfMonth(aMonth('2025-04-01'), today)).toBe('d’avril 2025');
    expect(formatOfMonth(aMonth('2026-11-01'), today)).toBe('de novembre');
  });
});

describe('formatMoney', () => {
  it('writes euros and cents with a comma, the sign after a no-break space', () => {
    expect(formatMoney(aMoney(800))).toBe('8,00\u00a0€');
    expect(formatMoney(aMoney(267))).toBe('2,67\u00a0€');
  });

  it('keeps two cent digits below one euro', () => {
    expect(formatMoney(aMoney(5))).toBe('0,05\u00a0€');
    expect(formatMoney(aMoney(0))).toBe('0,00\u00a0€');
  });

  it('groups the thousands of euros', () => {
    expect(formatMoney(aMoney(123456))).toBe('1\u202f234,56\u00a0€');
  });
});

describe('formatMonth and formatMonthLabel', () => {
  it('writes the month in full, with a capital only for a label', () => {
    expect(formatMonth(aMonth('2026-12-18'))).toBe('décembre');
    expect(formatMonthLabel(aMonth('2026-12-18'))).toBe('Décembre');
    expect(formatMonth(aMonth('2027-01-01'))).toBe('janvier');
    expect(formatMonthLabel(aMonth('2027-01-01'))).toBe('Janvier');
  });

  it('adds the year of a month of another year, past or to come', () => {
    const today = aLocalDate('2026-12-18');

    expect(formatMonth(aMonth('2025-11-01'), today)).toBe('novembre 2025');
    expect(formatMonthLabel(aMonth('2025-11-01'), today)).toBe('Novembre 2025');
    expect(formatMonthLabel(aMonth('2027-01-01'), today)).toBe('Janvier 2027');
  });

  it('leaves the year out in the same year', () => {
    const today = aLocalDate('2026-12-18');

    expect(formatMonth(aMonth('2026-11-01'), today)).toBe('novembre');
    expect(formatMonthLabel(aMonth('2026-11-01'), today)).toBe('Novembre');
  });
});

describe('formatMonthAndYear', () => {
  it('always gives the year, with a capital', () => {
    expect(formatMonthAndYear(aMonth('2026-11-01'))).toBe('Novembre 2026');
    expect(formatMonthAndYear(aMonth('2027-01-31'))).toBe('Janvier 2027');
  });
});

describe('formatNumericDate', () => {
  it('gives the day, the month and the year, keeping the leading zeros', () => {
    expect(formatNumericDate(aLocalDate('2026-11-03'))).toBe('03/11/2026');
    expect(formatNumericDate(aLocalDate('2027-01-31'))).toBe('31/01/2027');
  });
});

describe('formatClosingDay', () => {
  it('is the first day of the next month', () => {
    expect(formatClosingDay(aMonth('2027-01-15'))).toBe('1er février');
  });

  it('goes over to the next year after December', () => {
    expect(formatClosingDay(aMonth('2026-12-31'))).toBe('1er janvier');
  });
});

describe('formatNames', () => {
  it.each([
    [[], ''],
    [['Claire'], 'Claire'],
    [['Claire', 'Paul'], 'Claire et Paul'],
    [['Claire', 'Paul', 'Zoé'], 'Claire, Paul et Zoé'],
  ])('writes %p as « %s »', (names, text) => {
    expect(formatNames(names)).toBe(text);
  });
});

describe('formatDayLabel', () => {
  it('gives the weekday, day and month, capitalised', () => {
    expect(formatDayLabel(aLocalDate('2026-12-18'))).toBe('Vendredi 18 décembre');
  });

  it('keeps the day whatever the time zone of the device', () => {
    expect(formatDayLabel(aLocalDate('2027-01-01'))).toBe('Vendredi 1 janvier');
  });
});

describe('formatDayNumber', () => {
  it('gives the day of the month, without a leading zero', () => {
    expect(formatDayNumber(aLocalDate('2026-12-04'))).toBe('4');
    expect(formatDayNumber(aLocalDate('2026-12-14'))).toBe('14');
  });
});

describe('formatDayRange', () => {
  it('gives the month once when both days share it', () => {
    expect(formatDayRange(aLocalDate('2026-12-14'), aLocalDate('2026-12-18'))).toBe(
      'Du 14 au 18 décembre',
    );
  });

  it('gives both months of a week across two of them', () => {
    expect(formatDayRange(aLocalDate('2026-12-28'), aLocalDate('2027-01-01'))).toBe(
      'Du 28 décembre au 1 janvier',
    );
  });
});

describe('formatTime', () => {
  it('gives hours and minutes on two digits', () => {
    expect(formatTime(new Date(2026, 11, 18, 8, 2))).toBe('08:02');
  });
});

describe('formatDate', () => {
  it('gives the day and month', () => {
    expect(formatDate(new Date(2026, 11, 30, 9, 0))).toBe('30 décembre');
  });
});

describe('formatInvitationCode', () => {
  it('splits a code into two blocks of 4', () => {
    expect(formatInvitationCode('K7QM4XRP')).toBe('K7QM-4XRP');
  });

  it('adds the dash once the first block is typed', () => {
    expect(formatInvitationCode('K7QM')).toBe('K7QM');
    expect(formatInvitationCode('K7QM4')).toBe('K7QM-4');
  });
});
