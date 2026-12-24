import { aMoney, aParticipant, aTripOverview } from '../../../../utils/tripFixtures';
import {
  findMyTrip,
  isCarFull,
  toAboardIds,
  toColleagueList,
  toContentState,
  toCostInput,
  toRoster,
  toValidateTripContent,
  toValidationErrorMessage,
} from '@/features/today/screens/ValidateTripScreen/helper';
import { FR, formatMoney } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import {
  DomainErrorCode,
  toTripId,
  TripErrorCode,
  type TripCandidate,
  type TripError,
  type TripShare,
} from '@taftafgo/domain/types';

const ME = aParticipant('me', 'Sam', true);
const CLAIRE = aParticipant('claire', 'Claire');
const PAUL = aParticipant('paul', 'Paul');
const TRIP = aTripOverview({ driver: ME, isMeAboard: true, passengers: [CLAIRE, PAUL] });
const VALIDATED_TRIP = aTripOverview({
  ...TRIP,
  passengers: [CLAIRE],
  absentees: [PAUL],
  validation: {
    validatedAt: '2026-12-18T18:00:00+00:00',
    passengerShareCents: aMoney(400),
    driverShareCents: aMoney(400),
  },
});

const aCandidate = (id: string, firstName: string | null, isAvailable = true): TripCandidate => ({
  memberId: aParticipant(id, firstName).memberId,
  firstName,
  isAvailable,
});

const ZOE = aCandidate('zoe', 'Zoé');

const toShares = (amounts: [string, number][]): TripShare[] =>
  amounts.map(([id, cents]) => ({
    participantId: aParticipant(id, null).memberId,
    amountCents: aMoney(cents),
  }));

/** Eight passengers aboard, as many as a car takes, then one absent person. */
const FULL_TRIP = aTripOverview({
  ...VALIDATED_TRIP,
  passengers: Array.from({ length: 8 }, (_, i) => aParticipant(`p${i}`, `Passager ${i}`)),
});

describe('findMyTrip', () => {
  it('finds the trip the user drives', () => {
    expect(findMyTrip([TRIP], TRIP.id)).toBe(TRIP);
  });

  it('finds nothing for another trip, someone else’s or a cancelled one', () => {
    expect(findMyTrip([TRIP], toTripId('trip-2')._unsafeUnwrap())).toBeUndefined();
    expect(findMyTrip([aTripOverview()], TRIP.id)).toBeUndefined();
    expect(findMyTrip([{ ...TRIP, isCancelled: true }], TRIP.id)).toBeUndefined();
  });
});

describe('toRoster', () => {
  it('ticks the people with a seat, and leaves the absent ones unticked', () => {
    expect(toRoster(VALIDATED_TRIP, {}, [])).toEqual([
      { id: 'claire', name: 'Claire', isAboard: true, isAdded: false },
      { id: 'paul', name: 'Paul', isAboard: false, isAdded: false },
    ]);
  });

  it('follows the ticks of the driver, then lists the colleagues added', () => {
    const roster = toRoster(VALIDATED_TRIP, { claire: false, paul: true }, [ZOE]);

    expect(toAboardIds(roster)).toEqual(['paul', 'zoe']);
    expect(roster.at(-1)).toEqual({ id: 'zoe', name: 'Zoé', isAboard: true, isAdded: true });
  });

  it('lists a colleague once when they got a seat after being added', () => {
    const roster = toRoster(TRIP, {}, [aCandidate('paul', 'Paul')]);

    expect(roster.map((member) => member.id)).toEqual(['claire', 'paul']);
  });

  it('names the people whose account is gone', () => {
    const trip = { ...TRIP, passengers: [aParticipant('gone', null)] };

    expect(toRoster(trip, {}, [])[0]?.name).toBe(FR.today.formerMember);
  });
});

describe('toCostInput', () => {
  it('shares the price between the driver and the people aboard', () => {
    expect(toCostInput(TRIP, toRoster(TRIP, { paul: false }, []))).toEqual({
      priceCents: 800,
      driverId: 'me',
      passengerIds: ['claire'],
    });
  });
});

describe('isCarFull', () => {
  it('is full with eight passengers aboard', () => {
    expect(isCarFull(toRoster(FULL_TRIP, {}, []))).toBe(true);
    expect(isCarFull(toRoster(FULL_TRIP, { p0: false }, []))).toBe(false);
  });
});

describe('toValidateTripContent', () => {
  it('tells what an absent person pays', () => {
    const content = toValidateTripContent(TRIP, toRoster(TRIP, { paul: false }, []), undefined);

    expect(content.driverInitial).toBe('S');
    expect(content.attendees).toEqual([
      {
        id: 'claire',
        name: 'Claire',
        initial: 'C',
        isAboard: true,
        note: null,
        isDisabled: false,
      },
      {
        id: 'paul',
        name: 'Paul',
        initial: 'P',
        isAboard: false,
        note: FR.validateTrip.absent,
        isDisabled: false,
      },
    ]);
  });

  it('says « Inscrits » only as long as the list is the one of the registered people', () => {
    const toTitle = (trip: typeof TRIP, added: TripCandidate[]) =>
      toValidateTripContent(trip, toRoster(trip, {}, added), undefined).sectionTitle;

    expect(toTitle(TRIP, [])).toBe(FR.validateTrip.registered);
    expect(toTitle(TRIP, [ZOE])).toBe(FR.validateTrip.passengers);
    expect(toTitle(VALIDATED_TRIP, [])).toBe(FR.validateTrip.passengers);
  });

  it('lets nobody else in once the car is full, but lets anyone out', () => {
    const content = toValidateTripContent(FULL_TRIP, toRoster(FULL_TRIP, {}, []), undefined);

    expect(content.isCarFull).toBe(true);
    expect(content.attendees.filter((a) => a.isDisabled).map((a) => a.id)).toEqual(['paul']);
  });

  it('tells the driver that the rounding is for them when the split is uneven', () => {
    const shares = toShares([
      ['me', 266],
      ['claire', 267],
      ['paul', 267],
    ]);

    const { split } = toValidateTripContent(TRIP, toRoster(TRIP, {}, []), shares);

    expect(split).toEqual({
      text: FR.today.costSplit(formatMoney(aMoney(800)), 3),
      emphasis: FR.today.costPerPassenger(formatMoney(aMoney(267))),
      explanation: [
        FR.validateTrip.oweMe('Claire et Paul', formatMoney(aMoney(267))),
        FR.validateTrip.myRoundedShare(formatMoney(aMoney(266))),
      ].join(' '),
    });
  });

  it('says « chacun » when everyone pays the same', () => {
    const shares = toShares([
      ['me', 400],
      ['claire', 400],
    ]);

    const { split } = toValidateTripContent(TRIP, toRoster(TRIP, { paul: false }, []), shares);

    expect(split).toEqual({
      text: FR.today.costSplit(formatMoney(aMoney(800)), 2),
      emphasis: FR.today.costEach(formatMoney(aMoney(400))),
      explanation: [
        FR.validateTrip.owesMe('Claire', formatMoney(aMoney(400))),
        FR.validateTrip.myShare(formatMoney(aMoney(400))),
      ].join(' '),
    });
  });

  it('leaves the whole price to a driver who rode alone', () => {
    const roster = toRoster(TRIP, { claire: false, paul: false }, []);

    expect(toValidateTripContent(TRIP, roster, toShares([['me', 800]])).split).toEqual({
      text: FR.today.costTrip(formatMoney(aMoney(800))),
      explanation: FR.validateTrip.alone,
    });
  });

  it('shows no split when the domain gives none', () => {
    expect(toValidateTripContent(TRIP, toRoster(TRIP, {}, []), undefined).split).toBeNull();
  });
});

describe('toContentState', () => {
  const CONTENT = toValidateTripContent(TRIP, toRoster(TRIP, {}, []), undefined);
  const ERROR: TripError = { code: DomainErrorCode.OFFLINE };
  const CACHED_AT = new Date('2026-12-18T17:00:00Z');

  it('keeps loading', () => {
    expect(toContentState({ status: ScreenStatus.LOADING }, null)).toEqual({
      status: ScreenStatus.LOADING,
    });
  });

  it('is ready with the trip, empty without it', () => {
    const state = { status: ScreenStatus.READY, data: [TRIP] } as const;

    expect(toContentState(state, CONTENT)).toEqual({ status: ScreenStatus.READY, data: CONTENT });
    expect(toContentState(state, null)).toEqual({ status: ScreenStatus.EMPTY });
  });

  it('keeps the trip of the cache behind an error, if it was there', () => {
    const retry = jest.fn();
    const cache = { data: [TRIP], cachedAt: CACHED_AT };
    const state = { status: ScreenStatus.ERROR, error: ERROR, cache, retry } as const;

    expect(toContentState(state, CONTENT)).toEqual({
      ...state,
      cache: { data: CONTENT, cachedAt: CACHED_AT },
    });
    expect(toContentState(state, null)).toEqual({ ...state, cache: null });
    expect(toContentState({ ...state, cache: null }, CONTENT)).toEqual({ ...state, cache: null });
  });
});

describe('toColleagueList', () => {
  const ROSTER = toRoster(TRIP, {}, []);

  it('says that the colleagues load, or that they could not', () => {
    expect(toColleagueList({ data: undefined, isError: false }, ROSTER)).toEqual({
      items: [],
      notice: FR.validateTrip.colleaguesLoading,
    });
    expect(toColleagueList({ data: undefined, isError: true }, ROSTER)).toEqual({
      items: [],
      notice: FR.validateTrip.colleaguesError,
    });
  });

  it('offers the colleagues not on the list yet, and says who is taken', () => {
    const data = [aCandidate('paul', 'Paul'), ZOE, aCandidate('marc', 'Marc', false)];

    expect(toColleagueList({ data, isError: false }, ROSTER)).toEqual({
      items: [
        { id: 'zoe', name: 'Zoé', initial: 'Z', note: null, isDisabled: false },
        {
          id: 'marc',
          name: 'Marc',
          initial: 'M',
          note: FR.validateTrip.colleagueUnavailable,
          isDisabled: true,
        },
      ],
      notice: null,
    });
  });

  it('says so when nobody is left to add', () => {
    expect(toColleagueList({ data: [], isError: false }, ROSTER)).toEqual({
      items: [],
      notice: FR.validateTrip.noColleague,
    });
  });

  it('adds nobody to a full car', () => {
    const list = toColleagueList({ data: [ZOE], isError: false }, toRoster(FULL_TRIP, {}, []));

    expect(list.items[0]?.isDisabled).toBe(true);
  });
});

describe('toValidationErrorMessage', () => {
  it('says nothing without a refusal', () => {
    expect(toValidationErrorMessage(null)).toBeNull();
  });

  it.each([
    [DomainErrorCode.NOT_FOUND, FR.validateTrip.tripGone],
    [TripErrorCode.TRIP_CANCELLED, FR.validateTrip.tripGone],
    [DomainErrorCode.FORBIDDEN, FR.validateTrip.forbidden],
    [TripErrorCode.TRIP_NOT_LEFT, FR.validateTrip.notLeft],
    [TripErrorCode.MONTH_CLOSED, FR.validateTrip.monthClosed],
    [TripErrorCode.VALIDATION_CHANGED, FR.validateTrip.validationChanged],
    [TripErrorCode.PASSENGERS_CHANGED, FR.validateTrip.passengersChanged],
    [TripErrorCode.PASSENGER_JOINED, FR.validateTrip.passengersChanged],
    [TripErrorCode.PRICE_CHANGED, FR.validateTrip.priceChanged],
    [TripErrorCode.TOO_MANY_PARTICIPANTS, FR.validateTrip.carFull],
    [TripErrorCode.PASSENGER_NOT_ADDABLE, FR.validateTrip.colleagueNotAddable],
    [TripErrorCode.PASSENGER_BUSY, FR.validateTrip.colleagueBusy],
    [TripErrorCode.PASSENGER_LEFT, FR.validateTrip.colleagueLeft],
    [TripErrorCode.TRIP_VALIDATED, FR.validateTrip.alreadyValidated],
    [DomainErrorCode.OFFLINE, FR.validateTrip.offline],
    [DomainErrorCode.UNEXPECTED, FR.validateTrip.unexpected],
  ])('explains %s', (code, message) => {
    expect(toValidationErrorMessage({ code })).toBe(message);
  });
});
