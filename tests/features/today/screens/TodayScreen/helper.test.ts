import { AFTER_DEPARTURE, BEFORE_DEPARTURE } from '../../../../utils/deviceTime';
import { aLocalDate } from '../../../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import { ChipVariant } from '@/components/Chip';
import { TripAction } from '@/features/today/components/TripCard';
import {
  toActionErrorMessage,
  toConfirmation,
  toRecentPeriod,
  toRecentSection,
  toTodayContent,
  toTripCardItem,
} from '@/features/today/screens/TodayScreen/helper';
import { TripChangeKind } from '@/types/tripChange';
import {
  DomainErrorCode,
  toGroupId,
  toTripId,
  TripErrorCode,
  type TripOverview,
} from '@taftafgo/domain/types';

const ME = aParticipant('me', 'Sam', true);

/** What the server booked for 8.00 EUR shared among three: the driver absorbs the rounding. */
const VALIDATION = {
  validatedAt: '2026-12-18T17:10:00.123456+00:00',
  passengerShareCents: aMoney(267),
  driverShareCents: aMoney(266),
};

const toItemBeforeDeparture = (trip: TripOverview) => toTripCardItem(trip, BEFORE_DEPARTURE);

const toItemAfterDeparture = (trip: TripOverview) => toTripCardItem(trip, AFTER_DEPARTURE);

const toContentBeforeDeparture = (trips: TripOverview[]) => toTodayContent(trips, BEFORE_DEPARTURE);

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

describe('toTodayContent', () => {
  const otherGroupTrip = aTripOverview({
    id: toTripId('trip-2')._unsafeUnwrap(),
    groupId: toGroupId('group-2')._unsafeUnwrap(),
    groupName: 'Les Couche-tard',
    freeSeats: 0,
  });

  it('keeps one section without a title when every car belongs to one group', () => {
    const second = aTripOverview({ id: toTripId('trip-2')._unsafeUnwrap(), freeSeats: 1 });

    const content = toContentBeforeDeparture([aTripOverview(), second]);

    expect(content.subtitle).toBe('2 voitures · 4 places libres');
    expect(content.sections).toHaveLength(1);
    expect(content.sections[0]?.title).toBeNull();
    expect(content.sections[0]?.trips.map((t) => t.id)).toEqual(['trip-1', 'trip-2']);
  });

  it('heads each group with its name when the day spans several groups', () => {
    const content = toContentBeforeDeparture([aTripOverview(), otherGroupTrip]);

    expect(content.sections.map((s) => [s.id, s.title])).toEqual([
      ['group-1', 'Les Lève-tôt'],
      ['group-2', 'Les Couche-tard'],
    ]);
  });

  it('counts one car and no free seat in the singular', () => {
    expect(toContentBeforeDeparture([otherGroupTrip]).subtitle).toBe('1 voiture · 0 place libre');
  });

  it('keeps the card of a cancelled trip but no longer counts its car', () => {
    const cancelledTrip = aTripOverview({
      id: toTripId('trip-3')._unsafeUnwrap(),
      freeSeats: 0,
      isCancelled: true,
    });

    const content = toContentBeforeDeparture([aTripOverview(), cancelledTrip]);

    expect(content.subtitle).toBe('1 voiture · 3 places libres');
    expect(content.sections[0]?.trips.map((t) => t.id)).toEqual(['trip-1', 'trip-3']);
  });

  it('no longer counts the seats of a car that has left', () => {
    const content = toTodayContent([aTripOverview()], AFTER_DEPARTURE);

    expect(content.subtitle).toBe('1 voiture · 0 place libre');
  });
});

describe('toRecentPeriod', () => {
  it('covers the 31 days up to yesterday', () => {
    expect(toRecentPeriod(aLocalDate('2026-12-18'))).toEqual({
      from: '2026-11-17',
      to: '2026-12-17',
    });
  });
});

describe('toRecentSection', () => {
  const aPastTrip = (id: string, date: string, overrides: Partial<TripOverview>): TripOverview =>
    aTripOverview({
      id: toTripId(id)._unsafeUnwrap(),
      date: aLocalDate(date),
      departsAt: `${date}T07:05:00+00:00`,
      ...overrides,
    });

  it('puts the trips the user has to validate first, then the latest ones', () => {
    const section = toRecentSection(
      [
        aPastTrip('old-to-validate', '2026-12-01', { driver: ME, isMeAboard: true }),
        aPastTrip('ridden', '2026-12-09', { passengers: [ME], isMeAboard: true }),
        aPastTrip('to-validate', '2026-12-10', { driver: ME, isMeAboard: true }),
        aPastTrip('missed', '2026-12-16', { absentees: [ME], validation: VALIDATION }),
        aPastTrip('validated', '2026-12-17', {
          driver: ME,
          isMeAboard: true,
          validation: VALIDATION,
        }),
      ],
      BEFORE_DEPARTURE,
    );

    expect(section).toMatchObject({ id: 'recent', title: 'Derniers trajets' });
    expect(section?.trips.map((t) => t.id)).toEqual([
      'to-validate',
      'old-to-validate',
      'validated',
      'missed',
      'ridden',
    ]);
  });

  it('says in the past who drove, and which day it was', () => {
    const section = toRecentSection(
      [
        aPastTrip('mine', '2026-12-17', { driver: ME, isMeAboard: true }),
        aPastTrip('hers', '2026-12-16', { passengers: [ME], isMeAboard: true }),
      ],
      BEFORE_DEPARTURE,
    );

    expect(section?.trips.map((t) => [t.title, t.times])).toEqual([
      ['Tu as conduit', 'Jeudi 17 décembre · 08:05 – 17:45'],
      ['Léa a conduit', 'Mercredi 16 décembre · 08:05 – 17:45'],
    ]);
  });

  it('is left out when only cancelled trips and the cars of others remain', () => {
    const trips = [
      aPastTrip('others', '2026-12-17', {}),
      aPastTrip('cancelled', '2026-12-16', { driver: ME, isMeAboard: true, isCancelled: true }),
    ];

    expect(toRecentSection(trips, BEFORE_DEPARTURE)).toBeNull();
  });
});

describe('toConfirmation', () => {
  it.each([
    [TripChangeKind.PROPOSED, 'Trajet proposé pour lundi 21 décembre.'],
    [TripChangeKind.UPDATED, 'Trajet modifié pour lundi 21 décembre.'],
    [TripChangeKind.CANCELLED, 'Trajet annulé pour lundi 21 décembre.'],
    [TripChangeKind.VALIDATED, 'Trajet de lundi 21 décembre validé.'],
    [TripChangeKind.CORRECTED, 'Trajet de lundi 21 décembre corrigé.'],
  ])('confirms a trip %s', (kind, message) => {
    expect(toConfirmation({ kind, date: aLocalDate('2026-12-21') })).toBe(message);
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
