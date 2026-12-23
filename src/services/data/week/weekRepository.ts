import {
  getTodayPresenceResponseSchema,
  listDayPlansResponseSchema,
  listTypicalDaysResponseSchema,
  voidResponseSchema,
} from './apiSchemas';
import { toDayPlans, toPresence, toTypicalWeek } from './mappers';
import { WEEK_SERVER_ERRORS, WeekRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import type { WeekRepository } from '@taftafgo/domain/types';

export interface WeekRepositoryParams {
  supabaseService: SupabaseService;
}

/** Implements WeekRepository over the week functions of the server. */
export const createWeekRepository = (params: WeekRepositoryParams): WeekRepository => {
  const supabaseService = params.supabaseService;
  const serverErrors = WEEK_SERVER_ERRORS;

  const getTypicalWeek: WeekRepository['getTypicalWeek'] = () =>
    callRpc({
      supabaseService,
      name: WeekRpc.LIST_TYPICAL_DAYS,
      schema: listTypicalDaysResponseSchema,
      serverErrors,
    }).map(toTypicalWeek);

  const saveTypicalWeek: WeekRepository['saveTypicalWeek'] = (typicalWeek) =>
    callRpc({
      supabaseService,
      name: WeekRpc.SAVE_TYPICAL_WEEK,
      args: { p_statuses: typicalWeek },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  const listDayPlans: WeekRepository['listDayPlans'] = (from, to) =>
    callRpc({
      supabaseService,
      name: WeekRpc.LIST_DAY_PLANS,
      args: { p_from: from, p_to: to },
      schema: listDayPlansResponseSchema,
      serverErrors,
    }).andThen(toDayPlans);

  const setDayPlan: WeekRepository['setDayPlan'] = (date, status) =>
    callRpc({
      supabaseService,
      name: WeekRpc.SET_DAY_PLAN,
      args: { p_date: date, p_status: status },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  const getTodayPresence: WeekRepository['getTodayPresence'] = () =>
    callRpc({
      supabaseService,
      name: WeekRpc.GET_TODAY_PRESENCE,
      schema: getTodayPresenceResponseSchema,
      serverErrors,
    }).andThen(toPresence);

  return { getTypicalWeek, saveTypicalWeek, listDayPlans, setDayPlan, getTodayPresence };
};
