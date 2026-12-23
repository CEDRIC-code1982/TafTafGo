import { errAsync, okAsync } from 'neverthrow';

import { DomainErrorCode } from '../../src/shared/types';
import {
  DayStatus,
  WeekErrorCode,
  type DayPlan,
  type Presence,
  type TypicalWeek,
  type WeekRepository,
} from '../../src/week/types';
import { createWeekService } from '../../src/week/weekService';
import { localDate, memberId } from '../fixtures';

const TYPICAL_WEEK: TypicalWeek = [
  DayStatus.REMOTE,
  DayStatus.DRIVER,
  DayStatus.PASSENGER,
  null,
  DayStatus.REMOTE,
];
const DAY_PLANS: DayPlan[] = [
  { date: localDate('2026-12-14'), status: DayStatus.REMOTE, isException: false },
];
const PRESENCE: Presence = {
  colleagueCount: 7,
  unseatedColleagues: [{ memberId: memberId('nora'), firstName: 'Nora' }],
};
const INVALID_INPUT = { code: DomainErrorCode.INVALID_INPUT };

const createFakeRepository = (): jest.Mocked<WeekRepository> => ({
  getTypicalWeek: jest.fn(() => okAsync(TYPICAL_WEEK)),
  saveTypicalWeek: jest.fn<
    ReturnType<WeekRepository['saveTypicalWeek']>,
    Parameters<WeekRepository['saveTypicalWeek']>
  >(() => okAsync(undefined)),
  listDayPlans: jest.fn<
    ReturnType<WeekRepository['listDayPlans']>,
    Parameters<WeekRepository['listDayPlans']>
  >(() => okAsync(DAY_PLANS)),
  setDayPlan: jest.fn<
    ReturnType<WeekRepository['setDayPlan']>,
    Parameters<WeekRepository['setDayPlan']>
  >(() => okAsync(undefined)),
  getTodayPresence: jest.fn<
    ReturnType<WeekRepository['getTodayPresence']>,
    Parameters<WeekRepository['getTodayPresence']>
  >(() => okAsync(PRESENCE)),
});

describe('weekService', () => {
  it('reads my typical week', async () => {
    const weekService = createWeekService({ weekRepository: createFakeRepository() });

    const result = await weekService.getTypicalWeek();

    expect(result._unsafeUnwrap()).toEqual(TYPICAL_WEEK);
  });

  it('saves a typical week of five days, some without a choice', async () => {
    const weekRepository = createFakeRepository();
    const weekService = createWeekService({ weekRepository });

    const result = await weekService.saveTypicalWeek(TYPICAL_WEEK);

    expect(result.isOk()).toBe(true);
    expect(weekRepository.saveTypicalWeek).toHaveBeenCalledWith(TYPICAL_WEEK);
  });

  it.each([
    ['four', TYPICAL_WEEK.slice(1)],
    ['six', [...TYPICAL_WEEK, null]],
  ])('refuses a typical week of %s days', async (_count, typicalWeek) => {
    const weekRepository = createFakeRepository();
    const weekService = createWeekService({ weekRepository });

    const result = await weekService.saveTypicalWeek(typicalWeek);

    expect(result._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
    expect(weekRepository.saveTypicalWeek).not.toHaveBeenCalled();
  });

  it('lists the day plans of a period, up to 31 days', async () => {
    const weekRepository = createFakeRepository();
    const weekService = createWeekService({ weekRepository });

    const result = await weekService.listDayPlans(localDate('2026-12-01'), localDate('2026-12-31'));

    expect(result._unsafeUnwrap()).toEqual(DAY_PLANS);
    expect(weekRepository.listDayPlans).toHaveBeenCalledWith('2026-12-01', '2026-12-31');
  });

  it.each([
    ['reversed', '2026-12-18', '2026-12-14'],
    ['longer than 31 days', '2026-12-01', '2027-01-01'],
    ['past the end of the calendar', '9999-12-20', '9999-12-31'],
  ])('refuses a period %s', async (_reason, from, to) => {
    const weekRepository = createFakeRepository();
    const weekService = createWeekService({ weekRepository });

    const result = await weekService.listDayPlans(localDate(from), localDate(to));

    expect(result._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
    expect(weekRepository.listDayPlans).not.toHaveBeenCalled();
  });

  it('sets one day', async () => {
    const weekRepository = createFakeRepository();
    const weekService = createWeekService({ weekRepository });

    const result = await weekService.setDayPlan(localDate('2026-12-16'), DayStatus.DRIVER);

    expect(result.isOk()).toBe(true);
    expect(weekRepository.setDayPlan).toHaveBeenCalledWith('2026-12-16', DayStatus.DRIVER);
  });

  it('passes on why a day cannot change', async () => {
    const weekRepository = createFakeRepository();
    weekRepository.setDayPlan.mockReturnValue(errAsync({ code: WeekErrorCode.ALREADY_RIDING }));
    const weekService = createWeekService({ weekRepository });

    const result = await weekService.setDayPlan(localDate('2026-12-16'), DayStatus.REMOTE);

    expect(result._unsafeUnwrapErr()).toEqual({ code: WeekErrorCode.ALREADY_RIDING });
  });

  it('reads who is at the office today', async () => {
    const weekService = createWeekService({ weekRepository: createFakeRepository() });

    const result = await weekService.getTodayPresence();

    expect(result._unsafeUnwrap()).toEqual(PRESENCE);
  });
});
