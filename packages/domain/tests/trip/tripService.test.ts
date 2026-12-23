import { errAsync, ok, okAsync } from 'neverthrow';

import { toTripId } from '../../src/shared/ids';
import { DomainErrorCode } from '../../src/shared/types';
import * as helper from '../../src/trip/helper';
import { createTripService } from '../../src/trip/tripService';
import {
  TripErrorCode,
  type Trip,
  type TripParticipant,
  type TripRepository,
} from '../../src/trip/types';
import { groupId, localDate, memberId, money } from '../fixtures';

const D = memberId('d');
const P = memberId('p');
const TRIP_ID = toTripId('trip-1')._unsafeUnwrap();
const TODAY = localDate('2026-12-17');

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
  ...overrides,
});

const createFakeRepository = (trips: Trip[] = []): TripRepository => ({
  listBetween: jest.fn(() => okAsync(trips)),
  join: jest.fn(() => okAsync(undefined)),
  leave: jest.fn(() => okAsync(undefined)),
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
  it('takes a seat through the repository', async () => {
    const tripRepository = createFakeRepository();
    const tripService = createTripService({ tripRepository });

    const result = await tripService.joinTrip(TRIP_ID);

    expect(result.isOk()).toBe(true);
    expect(tripRepository.join).toHaveBeenCalledWith(TRIP_ID);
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
