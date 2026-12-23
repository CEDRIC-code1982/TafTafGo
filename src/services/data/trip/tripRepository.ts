import { listMyTripsResponseSchema, voidResponseSchema } from './apiSchemas';
import { toTrips } from './mappers';
import { TRIP_SERVER_ERRORS, TripRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import type { TripRepository } from '@taftafgo/domain/types';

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

  const join: TripRepository['join'] = (tripId) =>
    callRpc({
      supabaseService,
      name: TripRpc.JOIN,
      args: { p_trip_id: tripId },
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

  return { listBetween, join, leave };
};
