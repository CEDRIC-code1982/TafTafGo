import { FR } from '@/locales';

describe('the totals of a statement', () => {
  it('writes several trips in the plural', () => {
    expect(FR.statementDocument.passengerTotal(9, '26,68 €')).toBe(
      'Passager : 9 trajets, 26,68 € à ma charge',
    );
    expect(FR.statementDocument.driverTotal(3, '14,68 €')).toBe(
      'Conducteur : 3 trajets, 14,68 € à la charge de mes passagers',
    );
  });

  it('writes a single trip in the singular', () => {
    expect(FR.statementDocument.passengerTotal(1, '2,67 €')).toBe(
      'Passager : 1 trajet, 2,67 € à ma charge',
    );
    expect(FR.statementDocument.driverTotal(1, '5,34 €')).toBe(
      'Conducteur : 1 trajet, 5,34 € à la charge de mes passagers',
    );
  });
});

describe('the sworn statement', () => {
  it('names the employee who signs it', () => {
    expect(FR.statementDocument.swornText('Léa Martin')).toBe(
      'Je soussigné(e) Léa Martin atteste sur l’honneur avoir effectué en covoiturage les trajets domicile-travail listés ci-dessus.',
    );
  });
});
