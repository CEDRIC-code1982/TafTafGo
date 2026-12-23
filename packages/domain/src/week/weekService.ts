import { errAsync } from 'neverthrow';

import { WORKDAY_COUNT } from './helper';
import type { WeekService, WeekServiceParams } from './types';
import { addDays, compareLocalDates } from '../shared/localDate';
import { DomainErrorCode, type LocalDate } from '../shared/types';

/** Longest period the server reads at once. */
const MAX_PLAN_PERIOD_DAYS = 31;

const isValidPeriod = (from: LocalDate, to: LocalDate): boolean =>
  compareLocalDates(from, to) <= 0 &&
  addDays(from, MAX_PLAN_PERIOD_DAYS - 1).match(
    (lastDay) => compareLocalDates(to, lastDay) <= 0,
    () => false,
  );

/** What I intend to do on working days; the server decides which days can still change. */
export const createWeekService = (params: WeekServiceParams): WeekService => {
  const weekRepository = params.weekRepository;

  const getTypicalWeek: WeekService['getTypicalWeek'] = () => weekRepository.getTypicalWeek();

  const saveTypicalWeek: WeekService['saveTypicalWeek'] = (typicalWeek) => {
    if (typicalWeek.length !== WORKDAY_COUNT) {
      return errAsync({ code: DomainErrorCode.INVALID_INPUT });
    }

    return weekRepository.saveTypicalWeek(typicalWeek);
  };

  const listDayPlans: WeekService['listDayPlans'] = (from, to) => {
    if (!isValidPeriod(from, to)) {
      return errAsync({ code: DomainErrorCode.INVALID_INPUT });
    }

    return weekRepository.listDayPlans(from, to);
  };

  const setDayPlan: WeekService['setDayPlan'] = (date, status) =>
    weekRepository.setDayPlan(date, status);

  const getTodayPresence: WeekService['getTodayPresence'] = () => weekRepository.getTodayPresence();

  return { getTypicalWeek, saveTypicalWeek, listDayPlans, setDayPlan, getTodayPresence };
};
