import { aLocalDate } from '../../../../utils/fakeServices';
import { aMoney } from '../../../../utils/tripFixtures';
import {
  PROPOSE_TRIP_FORM_SCHEMA,
  parsePriceCents,
  parseTime,
  toDayOptions,
  toDefaultDate,
  toPriceCents,
  toSplitPreviewText,
  toSubmitErrorMessage,
  toWeekDates,
} from '@/features/today/screens/ProposeTripScreen/helper';
import { DomainErrorCode, TripErrorCode } from '@taftafgo/domain/types';

const WEEK_OF_14_DECEMBER = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const WEEK_OF_21_DECEMBER = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];

/** The text of a preview in one line, with the narrow spaces of the French format made plain. */
const toPlainText = (preview: { lead: string; emphasis: string; tail: string }) =>
  `${preview.lead}${preview.emphasis}${preview.tail}`.replace(/\s/g, ' ');

/** The messages the form schema gives, by field. */
const toFieldMessages = (form: { departureTime: string; returnTime: string; price: string }) => {
  const parsed = PROPOSE_TRIP_FORM_SCHEMA.safeParse(form);
  const messages: Record<string, string> = {};
  for (const issue of parsed.error?.issues ?? []) {
    messages[String(issue.path[0])] = issue.message;
  }

  return messages;
};

describe('toWeekDates', () => {
  it('gives Monday to Friday of the current week on a workday', () => {
    expect(toWeekDates(aLocalDate('2026-12-16'))).toEqual(WEEK_OF_14_DECEMBER);
    expect(toWeekDates(aLocalDate('2026-12-14'))).toEqual(WEEK_OF_14_DECEMBER);
    expect(toWeekDates(aLocalDate('2026-12-18'))).toEqual(WEEK_OF_14_DECEMBER);
  });

  it('gives next week on a Saturday and on a Sunday', () => {
    expect(toWeekDates(aLocalDate('2026-12-19'))).toEqual(WEEK_OF_21_DECEMBER);
    expect(toWeekDates(aLocalDate('2026-12-20'))).toEqual(WEEK_OF_21_DECEMBER);
  });
});

describe('toDefaultDate', () => {
  it('picks today, or the first workday to come', () => {
    const dates = toWeekDates(aLocalDate('2026-12-16'));

    expect(toDefaultDate(dates, aLocalDate('2026-12-16'))).toBe('2026-12-16');
    expect(toDefaultDate(dates, aLocalDate('2026-12-13'))).toBe('2026-12-14');
    expect(toDefaultDate(dates, aLocalDate('2026-12-19'))).toBeUndefined();
  });
});

describe('toDayOptions', () => {
  it('greys out the days gone by and marks the day picked', () => {
    const today = aLocalDate('2026-12-16');
    const options = toDayOptions(toWeekDates(today), today, aLocalDate('2026-12-17'));

    expect(options.map((o) => o.isPast)).toEqual([true, true, false, false, false]);
    expect(options.map((o) => o.isSelected)).toEqual([false, false, false, true, false]);
    expect(options[0]).toMatchObject({
      id: '2026-12-14',
      weekdayLabel: 'lun',
      dayNumber: '14',
      accessibilityLabel: 'Lundi 14 décembre',
    });
  });
});

describe('parsePriceCents', () => {
  it.each([
    ['8', 800],
    ['8,5', 850],
    ['8.50', 850],
    ['8,50 €', 850],
    [' 12,05 ', 1205],
    ['30', 3000],
  ])('reads « %s » as %i cents', (text, cents) => {
    expect(parsePriceCents(text)).toBe(cents);
  });

  it.each(['', 'huit', '8,505', '-8', '8,', '100', '8 50'])(
    'refuses « %s », which is no price',
    (text) => {
      expect(parsePriceCents(text)).toBeNull();
    },
  );
});

describe('toPriceCents', () => {
  it('keeps the prices a trip can cost, from 1 € to 30 €', () => {
    expect(toPriceCents('1')).toBe(100);
    expect(toPriceCents('30')).toBe(3000);
    expect(toPriceCents('0,99')).toBeUndefined();
    expect(toPriceCents('30,01')).toBeUndefined();
    expect(toPriceCents('')).toBeUndefined();
  });
});

describe('parseTime', () => {
  it.each([
    ['08:05', '08:05'],
    ['8:05', '08:05'],
    ['8h05', '08:05'],
    ['8h', '08:00'],
    ['18H30', '18:30'],
    ['23:59', '23:59'],
  ])('reads « %s » as %s', (text, time) => {
    expect(parseTime(text)).toBe(time);
  });

  it.each(['', '8', '24:00', '12:60', '8:5', 'midi'])('refuses « %s »', (text) => {
    expect(parseTime(text)).toBeNull();
  });
});

describe('PROPOSE_TRIP_FORM_SCHEMA', () => {
  it('takes a valid form', () => {
    expect(toFieldMessages({ departureTime: '8h', returnTime: '18:00', price: '8' })).toEqual({});
  });

  it('explains each field that is wrong', () => {
    expect(toFieldMessages({ departureTime: 'midi', returnTime: '25:00', price: '' })).toEqual({
      departureTime: 'Indique une heure au format 08:00.',
      returnTime: 'Indique une heure au format 08:00.',
      price: 'Indique le prix de l’aller-retour.',
    });
    expect(toFieldMessages({ departureTime: '08:00', returnTime: '18:00', price: 'huit' })).toEqual(
      { price: 'Indique un montant, par exemple 8 ou 8,50.' },
    );
    expect(toFieldMessages({ departureTime: '08:00', returnTime: '18:00', price: '40' })).toEqual({
      price: 'Un trajet coûte de 1 € à 30 €.',
    });
  });

  it('wants the way back after the way out', () => {
    expect(toFieldMessages({ departureTime: '18:00', returnTime: '08:00', price: '8' })).toEqual({
      returnTime: 'Le retour se fait après le départ, le même jour.',
    });
    expect(toFieldMessages({ departureTime: '08:00', returnTime: '08:00', price: '8' })).toEqual({
      returnTime: 'Le retour se fait après le départ, le même jour.',
    });
  });
});

describe('toSplitPreviewText', () => {
  it('says everyone pays the same when the price splits evenly', () => {
    const preview = toSplitPreviewText(aMoney(800), {
      participantCount: 4,
      passengerShareCents: aMoney(200),
      driverShareCents: aMoney(200),
      isEven: true,
    });

    expect(preview.emphasis.replace(/\s/g, ' ')).toBe('2,00 € chacun');
    expect(toPlainText(preview)).toBe('8,00 € ÷ 4 = 2,00 € chacun, toi compris');
  });

  it('shows the driver absorbing the cent left over', () => {
    const preview = toSplitPreviewText(aMoney(800), {
      participantCount: 3,
      passengerShareCents: aMoney(267),
      driverShareCents: aMoney(266),
      isEven: false,
    });

    expect(toPlainText(preview)).toBe('8,00 € ÷ 3 = 2,67 € par passager, 2,66 € pour toi');
  });
});

describe('toSubmitErrorMessage', () => {
  it('shows nothing while the server has refused nothing', () => {
    expect(toSubmitErrorMessage(null)).toBeNull();
  });

  it.each([
    [TripErrorCode.ALREADY_DRIVING, 'Tu conduis déjà ce jour-là.'],
    [
      TripErrorCode.ALREADY_RIDING,
      'Tu es passager ce jour-là : retire-toi de cette voiture pour conduire.',
    ],
    [TripErrorCode.TRIP_PAST, 'Ce jour est passé : choisis aujourd’hui ou un jour à venir.'],
    [TripErrorCode.PRICE_OUT_OF_RANGE, 'Un trajet coûte de 1 € à 30 €.'],
    [DomainErrorCode.FORBIDDEN, 'Tu ne fais plus partie de ce groupe.'],
    [DomainErrorCode.OFFLINE, 'Pas de réseau : réessaie une fois connecté.'],
    [DomainErrorCode.UNEXPECTED, 'Le trajet n’a pas pu être proposé. Réessaie dans un instant.'],
  ])('explains %s', (code, message) => {
    expect(toSubmitErrorMessage({ code })).toBe(message);
  });
});
