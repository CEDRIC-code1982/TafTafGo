import { AFTER_DEPARTURE, BEFORE_DEPARTURE } from '../../utils/deviceTime';
import { aMoney, aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { ChipVariant } from '@/components/Chip';
import { TripAction } from '@/features/today/components/TripCard';
import { isMeAbsent, toActionErrorMessage, toTripCardItem } from '@/features/today/tripCardItem';
import { DomainErrorCode, TripErrorCode, type TripOverview } from '@taftafgo/domain/types';

const ME = aParticipant('me', 'Sam', true);

/** What the server booked for 8.00 EUR shared among three: the driver absorbs the rounding. */
const VALIDATION = {
  validatedAt: '2026-12-18T17:10:00.123456+00:00',
  passengerShareCents: aMoney(267),
  driverShareCents: aMoney(266),
};

const toItemBeforeDeparture = (trip: TripOverview) => toTripCardItem(trip, BEFORE_DEPARTURE);

const toItemAfterDeparture = (trip: TripOverview) => toTripCardItem(trip, AFTER_DEPARTURE);

/** Léa's car with the signed-in user aboard, among `participantCount` people. */
const aTripWithMeAboard = (
  participantCount: number,
  shareCents: number,
  isEven: boolean,
): TripOverview =>
  aTripOverview({
    passengers: [ME],
    freeSeats: 2,
    isMeAboard: true,
    split: { participantCount, passengerShareCents: aMoney(shareCents), isEven },
  });

describe('isMeAbsent', () => {
  it('tells whoever missed the trip from the others', () => {
    expect(isMeAbsent(aTripOverview({ absentees: [ME] }))).toBe(true);
    expect(isMeAbsent(aTripOverview({ absentees: [aParticipant('nora', 'Nora')] }))).toBe(false);
  });
});

describe('toTripCardItem', () => {
  it('shows a car the user is not in with its price per trip and a « Monter » button', () => {
    const item = toItemBeforeDeparture(aTripOverview());

    expect(item).toEqual({
      id: 'trip-1',
      title: 'Léa conduit',
      times: 'Départ 08:05 · retour 17:45',
      driver: { id: 'lea', initial: 'L', name: 'Léa' },
      isMine: false,
      chip: null,
      passengers: [],
      freeSeatCount: 3,
      seatsLabel: '3 places libres',
      cost: { text: '8,00\u00a0€ le trajet' },
      hint: null,
      action: TripAction.JOIN,
      actionLabel: 'Monter dans la voiture de Léa',
    });
  });

  it('splits 8,00 € among 4 as 2,00 € each when everyone pays the same', () => {
    const item = toItemBeforeDeparture(aTripWithMeAboard(4, 200, true));

    expect(item.cost).toEqual({ text: '8,00\u00a0€ ÷ 4 = ', emphasis: '2,00\u00a0€ chacun' });
  });

  it('splits 8,00 € among 3 as 2,67 € per passenger when the driver absorbs the rounding', () => {
    const item = toItemBeforeDeparture(aTripWithMeAboard(3, 267, false));

    expect(item.cost).toEqual({ text: '8,00\u00a0€ ÷ 3 = ', emphasis: '2,67\u00a0€ par passager' });
  });

  it('marks the car the user rides in and offers to get out of it', () => {
    const item = toItemBeforeDeparture(aTripWithMeAboard(4, 200, true));

    expect(item.isMine).toBe(true);
    expect(item.chip).toEqual({ label: 'Ta voiture', variant: ChipVariant.PASSENGER });
    expect(item.passengers).toEqual([{ id: 'me', initial: 'S', name: 'Sam' }]);
    expect(item.action).toBe(TripAction.LEAVE);
    expect(item.actionLabel).toBe('Me retirer de la voiture de Léa');
  });

  it('gives the driver their car to change, and the price while they ride alone', () => {
    const item = toItemBeforeDeparture(aTripOverview({ driver: ME, isMeAboard: true }));

    expect(item.title).toBe('Tu conduis');
    expect(item.chip).toEqual({ label: 'Ta voiture', variant: ChipVariant.DRIVER });
    expect(item.action).toBe(TripAction.EDIT);
    expect(item.actionLabel).toBe('Modifier mon trajet');
    expect(item.cost).toEqual({ text: '8,00\u00a0€ le trajet' });
  });

  it('shows a cancelled trip to its passengers with nothing to do, nor to pay', () => {
    const item = toItemBeforeDeparture(
      aTripOverview({ passengers: [ME], freeSeats: 0, isMeAboard: true, isCancelled: true }),
    );

    expect(item).toMatchObject({
      title: 'Léa conduit',
      isMine: false,
      chip: { label: 'Annulé', variant: ChipVariant.CANCELLED },
      freeSeatCount: 0,
      seatsLabel: null,
      cost: { text: 'Rien à payer' },
      action: TripAction.NONE,
      actionLabel: '',
    });
  });

  it('shows a full car without any button', () => {
    const item = toItemBeforeDeparture(aTripOverview({ freeSeats: 0 }));

    expect(item.seatsLabel).toBe('Complet');
    expect(item.action).toBe(TripAction.NONE);
  });

  it('does not say that a validated car was full', () => {
    const validation = {
      validatedAt: '2026-12-18T17:10:00.123456+00:00',
      passengerShareCents: aMoney(400),
      driverShareCents: aMoney(400),
    };
    const item = toItemBeforeDeparture(aTripOverview({ freeSeats: 0, validation }));

    expect(item.seatsLabel).toBeNull();
  });

  it('says « 1 place libre » in the singular', () => {
    expect(toItemBeforeDeparture(aTripOverview({ freeSeats: 1 })).seatsLabel).toBe('1 place libre');
  });

  it('names a member who left « Ancien membre », and capitalises an initial', () => {
    const item = toItemBeforeDeparture(
      aTripOverview({
        driver: aParticipant('gone', null),
        passengers: [aParticipant('emile', 'émile')],
      }),
    );

    expect(item.driver).toEqual({ id: 'gone', initial: '?', name: 'Ancien membre' });
    expect(item.title).toBe('Ancien membre conduit');
    expect(item.passengers).toEqual([{ id: 'emile', initial: 'É', name: 'émile' }]);
  });
});

describe('toTripCardItem, once the trip has left', () => {
  it('asks its driver to say who rode, and no longer counts free seats', () => {
    const item = toItemAfterDeparture(aTripOverview({ driver: ME, isMeAboard: true }));

    expect(item).toMatchObject({
      action: TripAction.VALIDATE,
      actionLabel: 'Valider mon trajet de vendredi 18 décembre',
      hint: 'Valide qui est monté pour créer les remboursements.',
      freeSeatCount: 0,
      seatsLabel: null,
    });
  });

  it('lets its driver correct what they validated', () => {
    const item = toItemAfterDeparture(
      aTripOverview({ driver: ME, isMeAboard: true, validation: VALIDATION }),
    );

    expect(item).toMatchObject({
      action: TripAction.CORRECT,
      actionLabel: 'Corriger mon trajet de vendredi 18 décembre',
      hint: null,
      cost: { text: 'Validé · ta part : ', emphasis: '2,66\u00a0€' },
    });
  });

  it('tells a passenger that the amount waits for the driver, with nothing to do', () => {
    const item = toItemAfterDeparture(aTripWithMeAboard(3, 267, false));

    expect(item).toMatchObject({
      action: TripAction.NONE,
      hint: 'Montant provisoire : Léa n’a pas encore validé.',
      cost: { emphasis: '2,67\u00a0€ par passager' },
    });
  });

  it('gives a passenger the share booked, and whom to ask when it is wrong', () => {
    const item = toItemAfterDeparture(
      aTripOverview({ passengers: [ME], isMeAboard: true, validation: VALIDATION }),
    );

    expect(item).toMatchObject({
      action: TripAction.NONE,
      hint: 'Une erreur ? Demande à Léa de corriger.',
      cost: { text: 'Validé · ta part : ', emphasis: '2,67\u00a0€' },
    });
  });

  it('tells whoever missed the trip that they pay nothing', () => {
    const item = toItemAfterDeparture(aTripOverview({ absentees: [ME], validation: VALIDATION }));

    expect(item.cost).toEqual({ text: 'Absent du trajet, tu ne paies rien' });
    expect(item.hint).toBe('Une erreur ? Demande à Léa de corriger.');
  });

  it('keeps to the price for a car the user has nothing to do with', () => {
    const item = toItemAfterDeparture(aTripOverview({ validation: VALIDATION }));

    expect(item.cost).toEqual({ text: 'Validé · 8,00\u00a0€ le trajet' });
    expect(item.hint).toBeNull();
    expect(item.action).toBe(TripAction.NONE);
  });

  it('has nothing to say about a cancelled trip', () => {
    const item = toItemAfterDeparture(
      aTripOverview({ driver: ME, isMeAboard: true, isCancelled: true }),
    );

    expect(item).toMatchObject({ action: TripAction.NONE, hint: null });
  });
});

describe('toActionErrorMessage', () => {
  it.each([
    [DomainErrorCode.TRIP_FULL, 'Cette voiture vient de se remplir.'],
    [TripErrorCode.TRIP_PAST, 'Ce trajet est passé : il ne se modifie plus.'],
    [
      TripErrorCode.DEPARTURE_PAST,
      'Ce trajet est déjà parti : c’est au conducteur de dire qui est monté.',
    ],
    [
      TripErrorCode.TRIP_VALIDATED,
      'Ce trajet est déjà parti : c’est au conducteur de dire qui est monté.',
    ],
    [
      TripErrorCode.ALREADY_DRIVING,
      'Tu conduis déjà ce jour-là : tu ne peux pas monter dans une autre voiture.',
    ],
    [
      TripErrorCode.ALREADY_RIDING,
      'Tu as déjà une place ce jour-là : retire-toi de cette voiture pour en changer.',
    ],
    [TripErrorCode.TRIP_CANCELLED, 'Ce trajet vient d’être annulé.'],
    [
      TripErrorCode.PRICE_CHANGED,
      'Le prix vient de changer. Regarde le nouveau prix avant de monter.',
    ],
    [DomainErrorCode.OFFLINE, 'Pas de réseau : réessaie une fois connecté.'],
    [DomainErrorCode.UNEXPECTED, 'Ça n’a pas marché. Réessaie dans un instant.'],
  ])('explains %p', (code, message) => {
    expect(toActionErrorMessage({ code })).toBe(message);
  });

  it.each([TripErrorCode.ALREADY_ON_TRIP, TripErrorCode.NOT_ON_TRIP])(
    'says nothing on %p: the reloaded card already shows it',
    (code) => {
      expect(toActionErrorMessage({ code })).toBeNull();
    },
  );
});
