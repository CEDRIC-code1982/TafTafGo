import { errAsync, ok, okAsync } from 'neverthrow';

import { toTripId } from '../../src/shared/ids';
import { DomainErrorCode } from '../../src/shared/types';
import * as helper from '../../src/trip/helper';
import { createTripService } from '../../src/trip/tripService';
import {
  TripErrorCode,
  type Trip,
  type TripParticipant,
  type TripProposal,
  type TripRepository,
  type TripTerms,
} from '../../src/trip/types';
import { groupId, localDate, memberId, money } from '../fixtures';

const D = memberId('d');
const P = memberId('p');
const TRIP_ID = toTripId('trip-1')._unsafeUnwrap();
const TODAY = localDate('2026-12-17');
const VALIDATED_AT = '2026-12-17T07:41:12.345678+00:00';

const participant = (id: string, isMe = false): TripParticipant => ({
  memberId: memberId(id),
  firstName: id.toUpperCase(),
  isMe,
});

const aTrip = (overrides: Partial<Trip> = {}): Trip => ({
  id: TRIP_ID,
  groupId: groupId('group-1'),
  groupName: 'Équipe Nord',
  date: TODAY,
  departureTime: '08:05',
  returnTime: '17:45',
  priceCents: money(800),
  seats: 3,
  driver: participant('d'),
  passengers: [],
  absentees: [],
  departsAt: '2026-12-17T07:05:00+00:00',
  validation: null,
  isCancelled: false,
  ...overrides,
});

const createFakeRepository = (trips: Trip[] = []): TripRepository => ({
  listBetween: jest.fn(() => okAsync(trips)),
  join: jest.fn(() => okAsync(undefined)),
  leave: jest.fn(() => okAsync(undefined)),
  create: jest.fn(() => okAsync(TRIP_ID)),
  update: jest.fn(() => okAsync(undefined)),
  cancel: jest.fn(() => okAsync(undefined)),
  validate: jest.fn(() => okAsync(undefined)),
  listCandidates: jest.fn(() => okAsync([])),
});

const TERMS: TripTerms = {
  departureTime: '08:30',
  returnTime: '17:30',
  priceCents: money(800),
  seats: 2,
};

const aProposal = (overrides: Partial<TripProposal> = {}): TripProposal => ({
  groupId: groupId('group-1'),
  date: TODAY,
  departureTime: '08:00',
  returnTime: '18:00',
  priceCents: money(800),
  seats: 3,
  ...overrides,
});

describe('tripService.splitCost', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns the split of the cost split rule', () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.splitCost({
      priceCents: money(800),
      driverId: D,
      passengerIds: [P],
    });

    expect(result._unsafeUnwrap()).toEqual([
      { participantId: 'd', amountCents: 400 },
      { participantId: 'p', amountCents: 400 },
    ]);
  });

  it('returns the error of an invalid input', () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.splitCost({ priceCents: money(50), driverId: D, passengerIds: [] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
  });

  it('turns a broken invariant into an error Result instead of an exception', () => {
    jest.spyOn(helper, 'splitTripCost').mockImplementation(() => {
      throw new Error('Shares sum to 799 cents instead of 800');
    });
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.splitCost({
      priceCents: money(800),
      driverId: D,
      passengerIds: [P],
    });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.SPLIT_INVARIANT_VIOLATED });
  });
});

describe('tripService.listTrips', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reads the trips of the period from the repository', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    await tripService.listTrips(TODAY, localDate('2027-01-16'));

    expect(tripRepository.listBetween).toHaveBeenCalledWith(TODAY, '2027-01-16');
  });

  it('refuses a period that runs backwards, without calling the server', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.listTrips(TODAY, localDate('2026-12-16'));

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
    expect(tripRepository.listBetween).not.toHaveBeenCalled();
  });

  it('refuses a period longer than 31 days', async () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = await tripService.listTrips(TODAY, localDate('2027-01-17'));

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
  });

  it('refuses a period whose last possible day does not exist', async () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = await tripService.listTrips(localDate('9999-12-31'), localDate('9999-12-31'));

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
  });

  it('shows no split while the driver rides alone', async () => {
    const tripService = createTripService({
      tripRepository: createFakeRepository([aTrip({ driver: participant('d', true) })]),
    });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrap()).toEqual([
      expect.objectContaining({ freeSeats: 3, split: null, isMeAboard: true }),
    ]);
  });

  it('previews an even split when the price divides exactly', async () => {
    const passengers = [participant('p1', true), participant('p2'), participant('p3')];
    const tripService = createTripService({
      tripRepository: createFakeRepository([aTrip({ passengers })]),
    });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrap()).toEqual([
      expect.objectContaining({
        freeSeats: 0,
        split: { participantCount: 4, passengerShareCents: 200, isEven: true },
        isMeAboard: true,
      }),
    ]);
  });

  it('previews the rounded-up passenger share when the driver absorbs the difference', async () => {
    const tripService = createTripService({
      tripRepository: createFakeRepository([
        aTrip({ passengers: [participant('p1'), participant('p2')] }),
      ]),
    });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrap()).toEqual([
      expect.objectContaining({
        freeSeats: 1,
        split: { participantCount: 3, passengerShareCents: 267, isEven: false },
        isMeAboard: false,
      }),
    ]);
  });

  it('never shows a negative number of free seats', async () => {
    const tripService = createTripService({
      tripRepository: createFakeRepository([
        aTrip({ seats: 1, passengers: [participant('p1'), participant('p2')] }),
      ]),
    });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrap()).toEqual([expect.objectContaining({ freeSeats: 0 })]);
  });

  it('splits nothing and frees no seat on a cancelled trip, still shown to its passengers', async () => {
    const passengers = [participant('p1', true), participant('p2')];
    const tripService = createTripService({
      tripRepository: createFakeRepository([aTrip({ passengers, isCancelled: true })]),
    });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrap()).toEqual([
      expect.objectContaining({ freeSeats: 0, split: null, isMeAboard: true, isCancelled: true }),
    ]);
  });

  it.each([
    [
      'uneven shares',
      ['p1', 'p2'],
      { passengerShareCents: money(267), driverShareCents: money(266) },
      { participantCount: 3, passengerShareCents: 267, isEven: false },
    ],
    [
      'even shares',
      ['p1'],
      { passengerShareCents: money(400), driverShareCents: money(400) },
      { participantCount: 2, passengerShareCents: 400, isEven: true },
    ],
    [
      // Not what the rule gives today: the booked amounts are shown, not computed again.
      'shares the rule would no longer give',
      ['p1'],
      { passengerShareCents: money(300), driverShareCents: money(500) },
      { participantCount: 2, passengerShareCents: 300, isEven: false },
    ],
    [
      'the whole price, on the driver who rode alone',
      [],
      { passengerShareCents: null, driverShareCents: money(800) },
      null,
    ],
  ])(
    'shows a validated trip with %s as booked, without a free seat',
    async (_, ids, shares, split) => {
      const trip = aTrip({
        passengers: ids.map((id) => participant(id)),
        validation: { validatedAt: VALIDATED_AT, ...shares },
      });
      const tripService = createTripService({ tripRepository: createFakeRepository([trip]) });

      const result = await tripService.listTrips(TODAY, TODAY);

      expect(result._unsafeUnwrap()).toEqual([expect.objectContaining({ freeSeats: 0, split })]);
    },
  );

  it('fails when the split of a trip fails', async () => {
    const tripService = createTripService({
      tripRepository: createFakeRepository([aTrip({ passengers: [participant('d')] })]),
    });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.DUPLICATE_PARTICIPANT });
  });

  it('fails when the split comes back without a passenger share', async () => {
    jest.spyOn(helper, 'splitTripCost').mockReturnValue(ok([]));
    const tripService = createTripService({
      tripRepository: createFakeRepository([aTrip({ passengers: [participant('p1')] })]),
    });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.SPLIT_INVARIANT_VIOLATED });
  });

  it('passes on the error of the repository', async () => {
    const tripRepository = createFakeRepository();
    tripRepository.listBetween = jest.fn(() => errAsync({ code: DomainErrorCode.OFFLINE }));
    const tripService = createTripService({ tripRepository });

    const result = await tripService.listTrips(TODAY, TODAY);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
  });
});

describe('tripService.joinTrip and leaveTrip', () => {
  it('takes a seat at the price the user saw', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.joinTrip(TRIP_ID, money(800));

    expect(result.isOk()).toBe(true);
    expect(tripRepository.join).toHaveBeenCalledWith(TRIP_ID, 800);
  });

  it('reports a price the driver has just changed', async () => {
    const tripRepository = createFakeRepository();
    tripRepository.join = jest.fn(() => errAsync({ code: TripErrorCode.PRICE_CHANGED }));
    const tripService = createTripService({ tripRepository });

    const result = await tripService.joinTrip(TRIP_ID, money(800));

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_CHANGED });
  });

  it('gives up a seat through the repository', async () => {
    const tripRepository = createFakeRepository();
    tripRepository.leave = jest.fn(() => errAsync({ code: TripErrorCode.TRIP_PAST }));
    const tripService = createTripService({ tripRepository });

    const result = await tripService.leaveTrip(TRIP_ID);

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.TRIP_PAST });
    expect(tripRepository.leave).toHaveBeenCalledWith(TRIP_ID);
  });
});

describe('tripService.previewFullCar', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('previews an even split once the seats are all taken, driver included', () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.previewFullCar(money(800), 3);

    expect(result._unsafeUnwrap()).toEqual({
      participantCount: 4,
      passengerShareCents: 200,
      driverShareCents: 200,
      isEven: true,
    });
  });

  it('previews the rounded-up passenger share and the driver absorbing the difference', () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.previewFullCar(money(800), 2);

    expect(result._unsafeUnwrap()).toEqual({
      participantCount: 3,
      passengerShareCents: 267,
      driverShareCents: 266,
      isEven: false,
    });
  });

  it('keeps the driver share non-negative at the lowest price with every seat taken', () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.previewFullCar(money(100), 8);

    expect(result._unsafeUnwrap()).toEqual({
      participantCount: 9,
      passengerShareCents: 12,
      driverShareCents: 4,
      isEven: false,
    });
  });

  it.each([0, 9, 2.5])('refuses %p seats', (seats) => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.previewFullCar(money(800), seats);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
  });

  it('passes on the error of the split', () => {
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.previewFullCar(money(50), 3);

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
  });

  it('fails when the split comes back without a passenger share', () => {
    jest.spyOn(helper, 'splitTripCost').mockReturnValue(ok([]));
    const tripService = createTripService({ tripRepository: createFakeRepository() });

    const result = tripService.previewFullCar(money(800), 3);

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.SPLIT_INVARIANT_VIOLATED });
  });
});

describe('tripService.proposeTrip', () => {
  it('offers a valid trip through the repository and returns its id', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.proposeTrip(aProposal());

    expect(result._unsafeUnwrap()).toBe(TRIP_ID);
    expect(tripRepository.create).toHaveBeenCalledWith(aProposal());
  });

  it.each([99, 3001])('refuses a price of %p cents without calling the server', async (cents) => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.proposeTrip(aProposal({ priceCents: money(cents) }));

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
    expect(tripRepository.create).not.toHaveBeenCalled();
  });

  it.each([
    ['no seat', { seats: 0 }],
    ['9 seats', { seats: 9 }],
    ['a time that is not HH:MM', { departureTime: '8:00' }],
    ['a time past 23:59', { returnTime: '24:00' }],
    ['a return at the departure time', { returnTime: '08:00' }],
    ['a return before the departure', { departureTime: '18:00', returnTime: '08:00' }],
  ])('refuses %s without calling the server', async (_, overrides) => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.proposeTrip(aProposal(overrides));

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
    expect(tripRepository.create).not.toHaveBeenCalled();
  });

  it('passes on the refusal of the server', async () => {
    const tripRepository = createFakeRepository();
    tripRepository.create = jest.fn(() => errAsync({ code: TripErrorCode.ALREADY_DRIVING }));
    const tripService = createTripService({ tripRepository });

    const result = await tripService.proposeTrip(aProposal());

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.ALREADY_DRIVING });
  });
});

describe('tripService.updateTrip', () => {
  it('changes a trip through the repository', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.updateTrip(TRIP_ID, TERMS);

    expect(result.isOk()).toBe(true);
    expect(tripRepository.update).toHaveBeenCalledWith(TRIP_ID, TERMS);
  });

  it.each([99, 3001])('refuses a price of %p cents without calling the server', async (cents) => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.updateTrip(TRIP_ID, { ...TERMS, priceCents: money(cents) });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
    expect(tripRepository.update).not.toHaveBeenCalled();
  });

  it.each([
    ['no seat', { seats: 0 }],
    ['9 seats', { seats: 9 }],
    ['a return before the departure', { returnTime: '08:00' }],
  ])('refuses %s without calling the server', async (_, overrides) => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.updateTrip(TRIP_ID, { ...TERMS, ...overrides });

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.INVALID_INPUT });
    expect(tripRepository.update).not.toHaveBeenCalled();
  });

  it('passes on the refusal of the server', async () => {
    const tripRepository = createFakeRepository();
    tripRepository.update = jest.fn(() => errAsync({ code: TripErrorCode.PRICE_LOCKED }));
    const tripService = createTripService({ tripRepository });

    const result = await tripService.updateTrip(TRIP_ID, TERMS);

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_LOCKED });
  });
});

describe('tripService.cancelTrip', () => {
  it('cancels a trip through the repository, and passes on its refusal', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    expect((await tripService.cancelTrip(TRIP_ID, [P])).isOk()).toBe(true);
    expect(tripRepository.cancel).toHaveBeenCalledWith(TRIP_ID, [P]);

    tripRepository.cancel = jest.fn(() => errAsync({ code: TripErrorCode.TRIP_PAST }));
    const refused = await tripService.cancelTrip(TRIP_ID, [P]);

    expect(refused._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.TRIP_PAST });
  });
});

describe('tripService.validateTrip', () => {
  it('tells who rode, who did not and who came on top', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });
    const trip = aTrip({ passengers: [participant('p1'), participant('p2')] });

    const result = await tripService.validateTrip(trip, [memberId('p1'), memberId('p3')]);

    expect(result.isOk()).toBe(true);
    expect(tripRepository.validate).toHaveBeenCalledWith(TRIP_ID, {
      priceCents: 800,
      validatedAt: null,
      riderIds: ['p1'],
      absenteeIds: ['p2'],
      addedIds: ['p3'],
    });
  });

  it('corrects a validation from the people it shows, absentees included', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });
    const trip = aTrip({
      passengers: [participant('p1'), participant('p3')],
      absentees: [participant('p2')],
      validation: {
        validatedAt: VALIDATED_AT,
        passengerShareCents: money(267),
        driverShareCents: money(266),
      },
    });

    await tripService.validateTrip(trip, [memberId('p1'), memberId('p2')]);

    expect(tripRepository.validate).toHaveBeenCalledWith(TRIP_ID, {
      priceCents: 800,
      validatedAt: VALIDATED_AT,
      riderIds: ['p1', 'p2'],
      absenteeIds: ['p3'],
      addedIds: [],
    });
  });

  it('lets the driver say that nobody rode with them', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.validateTrip(aTrip({ passengers: [participant('p')] }), []);

    expect(result.isOk()).toBe(true);
    expect(tripRepository.validate).toHaveBeenCalledWith(
      TRIP_ID,
      expect.objectContaining({ riderIds: [], absenteeIds: ['p'], addedIds: [] }),
    );
  });

  it.each([
    [
      '9 passengers',
      Array.from({ length: 9 }, (_, i) => memberId(`p${i}`)),
      TripErrorCode.TOO_MANY_PARTICIPANTS,
    ],
    ['the same passenger twice', [P, P], TripErrorCode.DUPLICATE_PARTICIPANT],
    ['the driver as a passenger', [D], TripErrorCode.DUPLICATE_PARTICIPANT],
  ])('refuses %s without calling the server', async (_, aboardIds, code) => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.validateTrip(aTrip(), aboardIds);

    expect(result._unsafeUnwrapErr()).toEqual({ code });
    expect(tripRepository.validate).not.toHaveBeenCalled();
  });

  it('passes on the refusal of the server', async () => {
    const tripRepository = createFakeRepository();
    tripRepository.validate = jest.fn(() => errAsync({ code: TripErrorCode.PASSENGERS_CHANGED }));
    const tripService = createTripService({ tripRepository });

    const result = await tripService.validateTrip(aTrip(), [P]);

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PASSENGERS_CHANGED });
  });
});

describe('tripService.listCandidates', () => {
  it('reads the candidates from the repository', async () => {
    const candidates = [{ memberId: P, firstName: 'Paul', isAvailable: false }];
    const tripRepository = createFakeRepository();
    tripRepository.listCandidates = jest.fn(() => okAsync(candidates));
    const tripService = createTripService({ tripRepository });

    const result = await tripService.listCandidates(TRIP_ID);

    expect(result._unsafeUnwrap()).toEqual(candidates);
    expect(tripRepository.listCandidates).toHaveBeenCalledWith(TRIP_ID);
  });
});
