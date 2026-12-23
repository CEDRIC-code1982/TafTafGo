import { aLocalDate } from '../../../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import { ChipVariant } from '@/components/Chip';
import { TripAction } from '@/features/today/components/TripCard';
import {
  toActionErrorMessage,
  toConfirmation,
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
    const item = toTripCardItem(aTripOverview());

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
      action: TripAction.JOIN,
      actionLabel: 'Monter dans la voiture de Léa',
    });
  });

  it('splits 8,00 € among 4 as 2,00 € each when everyone pays the same', () => {
    const item = toTripCardItem(aTripWithMeAboard(4, 200, true));

    expect(item.cost).toEqual({ text: '8,00\u00a0€ ÷ 4 = ', emphasis: '2,00\u00a0€ chacun' });
  });

  it('splits 8,00 € among 3 as 2,67 € per passenger when the driver absorbs the rounding', () => {
    const item = toTripCardItem(aTripWithMeAboard(3, 267, false));

    expect(item.cost).toEqual({ text: '8,00\u00a0€ ÷ 3 = ', emphasis: '2,67\u00a0€ par passager' });
  });

  it('marks the car the user rides in and offers to get out of it', () => {
    const item = toTripCardItem(aTripWithMeAboard(4, 200, true));

    expect(item.isMine).toBe(true);
    expect(item.chip).toEqual({ label: 'Ta voiture', variant: ChipVariant.PASSENGER });
    expect(item.passengers).toEqual([{ id: 'me', initial: 'S', name: 'Sam' }]);
    expect(item.action).toBe(TripAction.LEAVE);
    expect(item.actionLabel).toBe('Me retirer de la voiture de Léa');
  });

  it('gives the driver their car to change, and the price while they ride alone', () => {
    const item = toTripCardItem(aTripOverview({ driver: ME, isMeAboard: true }));

    expect(item.title).toBe('Tu conduis');
    expect(item.chip).toEqual({ label: 'Ta voiture', variant: ChipVariant.DRIVER });
    expect(item.action).toBe(TripAction.EDIT);
    expect(item.actionLabel).toBe('Modifier mon trajet');
    expect(item.cost).toEqual({ text: '8,00\u00a0€ le trajet' });
  });

  it('shows a cancelled trip to its passengers with nothing to do, nor to pay', () => {
    const item = toTripCardItem(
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
    const item = toTripCardItem(aTripOverview({ freeSeats: 0 }));

    expect(item.seatsLabel).toBe('Complet');
    expect(item.action).toBe(TripAction.NONE);
  });

  it('does not say that a validated car was full', () => {
    const validation = {
      validatedAt: '2026-12-18T17:10:00.123456+00:00',
      passengerShareCents: aMoney(400),
      driverShareCents: aMoney(400),
    };
    const item = toTripCardItem(aTripOverview({ freeSeats: 0, validation }));

    expect(item.seatsLabel).toBeNull();
  });

  it('says « 1 place libre » in the singular', () => {
    expect(toTripCardItem(aTripOverview({ freeSeats: 1 })).seatsLabel).toBe('1 place libre');
  });

  it('names a member who left « Ancien membre », and capitalises an initial', () => {
    const item = toTripCardItem(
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

describe('toTodayContent', () => {
  const otherGroupTrip = aTripOverview({
    id: toTripId('trip-2')._unsafeUnwrap(),
    groupId: toGroupId('group-2')._unsafeUnwrap(),
    groupName: 'Les Couche-tard',
    freeSeats: 0,
  });

  it('keeps one section without a title when every car belongs to one group', () => {
    const second = aTripOverview({ id: toTripId('trip-2')._unsafeUnwrap(), freeSeats: 1 });

    const content = toTodayContent([aTripOverview(), second]);

    expect(content.subtitle).toBe('2 voitures · 4 places libres');
    expect(content.sections).toHaveLength(1);
    expect(content.sections[0]?.title).toBeNull();
    expect(content.sections[0]?.trips.map((t) => t.id)).toEqual(['trip-1', 'trip-2']);
  });

  it('heads each group with its name when the day spans several groups', () => {
    const content = toTodayContent([aTripOverview(), otherGroupTrip]);

    expect(content.sections.map((s) => [s.id, s.title])).toEqual([
      ['group-1', 'Les Lève-tôt'],
      ['group-2', 'Les Couche-tard'],
    ]);
  });

  it('counts one car and no free seat in the singular', () => {
    expect(toTodayContent([otherGroupTrip]).subtitle).toBe('1 voiture · 0 place libre');
  });

  it('keeps the card of a cancelled trip but no longer counts its car', () => {
    const cancelledTrip = aTripOverview({
      id: toTripId('trip-3')._unsafeUnwrap(),
      freeSeats: 0,
      isCancelled: true,
    });

    const content = toTodayContent([aTripOverview(), cancelledTrip]);

    expect(content.subtitle).toBe('1 voiture · 3 places libres');
    expect(content.sections[0]?.trips.map((t) => t.id)).toEqual(['trip-1', 'trip-3']);
  });
});

describe('toConfirmation', () => {
  it.each([
    [TripChangeKind.PROPOSED, 'Trajet proposé pour lundi 21 décembre.'],
    [TripChangeKind.UPDATED, 'Trajet modifié pour lundi 21 décembre.'],
    [TripChangeKind.CANCELLED, 'Trajet annulé pour lundi 21 décembre.'],
  ])('confirms a trip %s', (kind, message) => {
    expect(toConfirmation({ kind, date: aLocalDate('2026-12-21') })).toBe(message);
  });
});

describe('toActionErrorMessage', () => {
  it.each([
    [DomainErrorCode.TRIP_FULL, 'Cette voiture vient de se remplir.'],
    [TripErrorCode.TRIP_PAST, 'Ce trajet est passé : il ne se modifie plus.'],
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
