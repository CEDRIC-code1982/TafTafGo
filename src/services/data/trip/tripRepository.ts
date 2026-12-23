import {
  createTripResponseSchema,
  listMyTripsResponseSchema,
  voidResponseSchema,
} from './apiSchemas';
import { toTrips } from './mappers';
import { TRIP_SERVER_ERRORS, TripRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import { toTripId, type TripRepository } from '@taftafgo/domain/types';

export interface TripRepositoryParams {
  supabaseService: SupabaseService;
}

/** Implements TripRepository over the trip functions of the server. */
export const createTripRepository = (params: TripRepositoryParams): TripRepository => {
  const supabaseService = params.supabaseService;
  const serverErrors = TRIP_SERVER_ERRORS;

  const listBetween: TripRepository['listBetween'] = (from, to) =>
    callRpc({
      supabaseService,
      name: TripRpc.LIST_MINE,
      args: { p_from: from, p_to: to },
      schema: listMyTripsResponseSchema,
      serverErrors,
    }).andThen(toTrips);

  const join: TripRepository['join'] = (tripId, priceCents) =>
    callRpc({
      supabaseService,
      name: TripRpc.JOIN,
      args: { p_trip_id: tripId, p_price_cents: priceCents },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  const leave: TripRepository['leave'] = (tripId) =>
    callRpc({
      supabaseService,
      name: TripRpc.LEAVE,
      args: { p_trip_id: tripId },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  const create: TripRepository['create'] = (proposal) =>
    callRpc({
      supabaseService,
      name: TripRpc.CREATE,
      args: {
        p_group_id: proposal.groupId,
        p_date: proposal.date,
        p_price_cents: proposal.priceCents,
        p_seats: proposal.seats,
        p_departure_time: proposal.departureTime,
        p_return_time: proposal.returnTime,
      },
      schema: createTripResponseSchema,
      serverErrors,
    }).andThen(toTripId);

  const update: TripRepository['update'] = (tripId, terms) =>
    callRpc({
      supabaseService,
      name: TripRpc.UPDATE,
      args: {
        p_trip_id: tripId,
        p_price_cents: terms.priceCents,
        p_seats: terms.seats,
        p_departure_time: terms.departureTime,
        p_return_time: terms.returnTime,
      },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  const cancel: TripRepository['cancel'] = (tripId, passengerIds) =>
    callRpc({
      supabaseService,
      name: TripRpc.CANCEL,
      args: { p_trip_id: tripId, p_passenger_ids: passengerIds },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  return { listBetween, join, leave, create, update, cancel };
};
