import { AFTER_DEPARTURE, BEFORE_DEPARTURE } from '../../../../utils/deviceTime';
import { aLocalDate } from '../../../../utils/fakeServices';
import { aMoney, aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import {
  toConfirmation,
  toPresenceLabel,
  toRecentPeriod,
  toRecentSection,
  toTodayContent,
  toUnseatedNotice,
} from '@/features/today/screens/TodayScreen/helper';
import { TripChangeKind } from '@/types/tripChange';
import { toGroupId, toTripId, type Presence, type TripOverview } from '@taftafgo/domain/types';

const ME = aParticipant('me', 'Sam', true);

/** What the server booked for 8.00 EUR shared among three: the driver absorbs the rounding. */
const VALIDATION = {
  validatedAt: '2026-12-18T17:10:00.123456+00:00',
  passengerShareCents: aMoney(267),
  driverShareCents: aMoney(266),
};

const toContentBeforeDeparture = (trips: TripOverview[]) => toTodayContent(trips, BEFORE_DEPARTURE);

/** A presence where the given colleagues have no seat; null is a colleague without a first name. */
const aPresence = (colleagueCount: number, firstNames: (string | null)[] = []): Presence => ({
  colleagueCount,
  unseatedColleagues: firstNames.map((firstName, i) => ({
    memberId: aParticipant(`colleague-${i}`, firstName).memberId,
    firstName,
  })),
});

describe('toPresenceLabel', () => {
  it.each([
    [1, '1 collègue au bureau'],
    [7, '7 collègues au bureau'],
  ])('counts %i colleagues', (colleagueCount, label) => {
    expect(toPresenceLabel(aPresence(colleagueCount))).toBe(label);
  });

  it('says nothing when nobody comes, or while the presence is not known', () => {
    expect(toPresenceLabel(aPresence(0))).toBeNull();
    expect(toPresenceLabel(undefined)).toBeNull();
  });
});

describe('toUnseatedNotice', () => {
  it.each([
    [['Nora'], 'Nora est au bureau mais n’a pas encore de place.'],
    [['Nora', 'Paul'], 'Nora et Paul sont au bureau mais n’ont pas encore de place.'],
    [[null, 'Paul'], 'Paul est au bureau mais n’a pas encore de place.'],
  ])('names the colleagues without a seat among %j', (firstNames, notice) => {
    expect(toUnseatedNotice(aPresence(7, firstNames))).toBe(notice);
  });

  it('says nothing when everyone has a seat, nobody has a name, or nothing is known', () => {
    expect(toUnseatedNotice(aPresence(7))).toBeNull();
    expect(toUnseatedNotice(aPresence(7, [null]))).toBeNull();
    expect(toUnseatedNotice(undefined)).toBeNull();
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
