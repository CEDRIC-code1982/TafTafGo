import { errAsync, okAsync } from 'neverthrow';

import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createTripRepository } from '@/services/data/trip';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import {
  DomainErrorCode,
  toGroupId,
  toLocalDate,
  toMemberId,
  toMoney,
  toTripId,
  TripErrorCode,
  type LocalDate,
  type TripId,
  type TripProposal,
  type TripTerms,
} from '@taftafgo/domain/types';

const TRIP_ID = '0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const GROUP_ID = '3f1c2b9e-8a4d-4c1e-9b2a-5d6e7f8a9b0c';
const DRIVER_ID = '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d';
const PASSENGER_ID = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';

const aDate = (value: string): LocalDate => toLocalDate(value)._unsafeUnwrap();
const aTripId = (): TripId => toTripId(TRIP_ID)._unsafeUnwrap();

const tripRow = {
  trip_id: TRIP_ID,
  group_id: GROUP_ID,
  group_name: 'Équipe',
  trip_date: '2026-12-24',
  departure_time: '08:05',
  return_time: '17:45',
  price_cents: 800,
  seats: 3,
  driver_member_id: DRIVER_ID,
  driver_first_name: 'Léa',
  is_driver_me: false,
  passengers: [{ member_id: PASSENGER_ID, first_name: null, is_me: true }],
  is_cancelled: false,
};

const createRepositoryAnswering = (data: unknown) => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(okAsync(data));

  return { supabaseService, tripRepository: createTripRepository({ supabaseService }) };
};

const createRepositoryRaising = (message: string) => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(
    errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message }),
  );

  return createTripRepository({ supabaseService });
};

describe('tripRepository', () => {
  describe('listBetween', () => {
    it('calls list_my_trips over the period and maps each trip', async () => {
      const { supabaseService, tripRepository } = createRepositoryAnswering([tripRow]);

      const result = await tripRepository.listBetween(aDate('2026-12-24'), aDate('2026-12-24'));

      expect(supabaseService.callRpc).toHaveBeenCalledWith('list_my_trips', {
        p_from: '2026-12-24',
        p_to: '2026-12-24',
      });
      expect(result._unsafeUnwrap()).toEqual([
        {
          id: TRIP_ID,
          groupId: GROUP_ID,
          groupName: 'Équipe',
          date: '2026-12-24',
          departureTime: '08:05',
          returnTime: '17:45',
          priceCents: 800,
          seats: 3,
          driver: { memberId: DRIVER_ID, firstName: 'Léa', isMe: false },
          passengers: [{ memberId: PASSENGER_ID, firstName: null, isMe: true }],
          isCancelled: false,
        },
      ]);
    });

    it('reads a trip its driver cancelled as cancelled', async () => {
      const { tripRepository } = createRepositoryAnswering([{ ...tripRow, is_cancelled: true }]);

      const result = await tripRepository.listBetween(aDate('2026-12-24'), aDate('2026-12-24'));

      expect(result._unsafeUnwrap()).toEqual([expect.objectContaining({ isCancelled: true })]);
    });

    it('reads a period without trips as an empty list', async () => {
      const { tripRepository } = createRepositoryAnswering([]);

      const result = await tripRepository.listBetween(aDate('2026-12-24'), aDate('2026-12-24'));

      expect(result._unsafeUnwrap()).toEqual([]);
    });

    it.each([
      ['not an array', null],
      ['a time with seconds', [{ ...tripRow, departure_time: '08:05:00' }]],
      ['a date the calendar does not have', [{ ...tripRow, trip_date: '2026-02-30' }]],
      ['a negative price', [{ ...tripRow, price_cents: -1 }]],
      ['a passenger id that is not a uuid', [{ ...tripRow, passengers: [{ member_id: 'x' }] }]],
    ])('reads an answer with %s as unexpected', async (_label, data) => {
      const { tripRepository } = createRepositoryAnswering(data);

      const result = await tripRepository.listBetween(aDate('2026-12-24'), aDate('2026-12-24'));

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });
  });

  describe('join', () => {
    const seenPrice = toMoney(800)._unsafeUnwrap();

    it('calls join_trip with the trip and the price the user saw', async () => {
      const { supabaseService, tripRepository } = createRepositoryAnswering(null);

      const result = await tripRepository.join(aTripId(), seenPrice);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('join_trip', {
        p_trip_id: TRIP_ID,
        p_price_cents: 800,
      });
      expect(result.isOk()).toBe(true);
    });

    it.each([
      ['ALREADY_ON_TRIP', TripErrorCode.ALREADY_ON_TRIP],
      ['PRICE_CHANGED', TripErrorCode.PRICE_CHANGED],
      ['TRIP_FULL', DomainErrorCode.TRIP_FULL],
      ['TRIP_CANCELLED', TripErrorCode.TRIP_CANCELLED],
      ['TRIP_NOT_FOUND', DomainErrorCode.NOT_FOUND],
    ])('translates %s', async (message, code) => {
      const result = await createRepositoryRaising(message).join(aTripId(), seenPrice);

      expect(result._unsafeUnwrapErr()).toEqual({ code });
    });
  });

  describe('leave', () => {
    it('calls leave_trip with the trip', async () => {
      const { supabaseService, tripRepository } = createRepositoryAnswering(null);

      const result = await tripRepository.leave(aTripId());

      expect(supabaseService.callRpc).toHaveBeenCalledWith('leave_trip', { p_trip_id: TRIP_ID });
      expect(result.isOk()).toBe(true);
    });

    it.each([
      ['NOT_ON_TRIP', TripErrorCode.NOT_ON_TRIP],
      ['TRIP_PAST', TripErrorCode.TRIP_PAST],
      ['TRIP_NOT_FOUND', DomainErrorCode.NOT_FOUND],
      ['INVALID_PERIOD', DomainErrorCode.UNEXPECTED],
    ])('translates %s', async (message, code) => {
      const result = await createRepositoryRaising(message).leave(aTripId());

      expect(result._unsafeUnwrapErr()).toEqual({ code });
    });
  });

  describe('create', () => {
    const proposal: TripProposal = {
      groupId: toGroupId(GROUP_ID)._unsafeUnwrap(),
      date: aDate('2026-12-24'),
      departureTime: '08:00',
      returnTime: '18:00',
      priceCents: toMoney(800)._unsafeUnwrap(),
      seats: 3,
    };

    it('calls create_trip with the proposal and returns the id of the trip', async () => {
      const { supabaseService, tripRepository } = createRepositoryAnswering(TRIP_ID);

      const result = await tripRepository.create(proposal);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('create_trip', {
        p_group_id: GROUP_ID,
        p_date: '2026-12-24',
        p_price_cents: 800,
        p_seats: 3,
        p_departure_time: '08:00',
        p_return_time: '18:00',
      });
      expect(result._unsafeUnwrap()).toBe(TRIP_ID);
    });

    it('reads an answer that is not an id as unexpected', async () => {
      const { tripRepository } = createRepositoryAnswering({ trip_id: TRIP_ID });

      const result = await tripRepository.create(proposal);

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
    });

    it.each([
      ['ALREADY_DRIVING', TripErrorCode.ALREADY_DRIVING],
      ['ALREADY_RIDING', TripErrorCode.ALREADY_RIDING],
      ['TRIP_PAST', TripErrorCode.TRIP_PAST],
      ['DEPARTURE_PAST', TripErrorCode.DEPARTURE_PAST],
      ['NOT_MEMBER', DomainErrorCode.FORBIDDEN],
      ['INVALID_TRIP_PRICE', DomainErrorCode.UNEXPECTED],
    ])('translates %s', async (message, code) => {
      const result = await createRepositoryRaising(message).create(proposal);

      expect(result._unsafeUnwrapErr()).toEqual({ code });
    });
  });

  describe('update', () => {
    const terms: TripTerms = {
      departureTime: '08:30',
      returnTime: '17:30',
      priceCents: toMoney(850)._unsafeUnwrap(),
      seats: 2,
    };

    it('calls update_trip with the terms, the group and the day left out', async () => {
      const { supabaseService, tripRepository } = createRepositoryAnswering(null);

      const result = await tripRepository.update(aTripId(), terms);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('update_trip', {
        p_trip_id: TRIP_ID,
        p_price_cents: 850,
        p_seats: 2,
        p_departure_time: '08:30',
        p_return_time: '17:30',
      });
      expect(result.isOk()).toBe(true);
    });

    it.each([
      ['PRICE_LOCKED', TripErrorCode.PRICE_LOCKED],
      ['SEATS_TAKEN', TripErrorCode.SEATS_TAKEN],
      ['DEPARTURE_PAST', TripErrorCode.DEPARTURE_PAST],
      ['TRIP_PAST', TripErrorCode.TRIP_PAST],
      ['TRIP_CANCELLED', TripErrorCode.TRIP_CANCELLED],
      ['NOT_DRIVER', DomainErrorCode.FORBIDDEN],
      ['TRIP_NOT_FOUND', DomainErrorCode.NOT_FOUND],
      ['INVALID_SEATS', DomainErrorCode.UNEXPECTED],
    ])('translates %s', async (message, code) => {
      const result = await createRepositoryRaising(message).update(aTripId(), terms);

      expect(result._unsafeUnwrapErr()).toEqual({ code });
    });
  });

  describe('cancel', () => {
    const passengerId = toMemberId(PASSENGER_ID)._unsafeUnwrap();

    it('calls cancel_trip with the trip and the passengers the driver knows of', async () => {
      const { supabaseService, tripRepository } = createRepositoryAnswering(null);

      const result = await tripRepository.cancel(aTripId(), [passengerId]);

      expect(supabaseService.callRpc).toHaveBeenCalledWith('cancel_trip', {
        p_trip_id: TRIP_ID,
        p_passenger_ids: [PASSENGER_ID],
      });
      expect(result.isOk()).toBe(true);
    });

    it.each([
      ['PASSENGER_JOINED', TripErrorCode.PASSENGER_JOINED],
      ['TRIP_CANCELLED', TripErrorCode.TRIP_CANCELLED],
      ['TRIP_PAST', TripErrorCode.TRIP_PAST],
      ['NOT_DRIVER', DomainErrorCode.FORBIDDEN],
    ])('translates %s', async (message, code) => {
      const result = await createRepositoryRaising(message).cancel(aTripId(), [passengerId]);

      expect(result._unsafeUnwrapErr()).toEqual({ code });
    });
  });
});
