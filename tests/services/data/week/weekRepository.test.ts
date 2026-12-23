import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate } from '../../../utils/fakeServices';
import { createFakeSupabaseService } from '../../../utils/fakeSupabaseService';
import { createWeekRepository } from '@/services/data/week';
import { SupabaseErrorKind } from '@/services/infra/supabase';
import { DayStatus, DomainErrorCode, WeekErrorCode } from '@taftafgo/domain/types';

const MONDAY = aLocalDate('2026-12-14');
const FRIDAY = aLocalDate('2026-12-18');

const createRepository = (data: unknown) => {
  const supabaseService = createFakeSupabaseService();
  supabaseService.callRpc.mockReturnValue(okAsync(data));

  return { supabaseService, weekRepository: createWeekRepository({ supabaseService }) };
};

describe('getTypicalWeek', () => {
  it('gives five days, Monday first, with no choice for the days left out', async () => {
    const { supabaseService, weekRepository } = createRepository([
      { weekday: 5, status: 'REMOTE' },
      { weekday: 2, status: 'DRIVER' },
    ]);

    const result = await weekRepository.getTypicalWeek();

    expect(result._unsafeUnwrap()).toEqual([null, DayStatus.DRIVER, null, null, DayStatus.REMOTE]);
    expect(supabaseService.callRpc.mock.calls[0]?.[0]).toBe('list_my_typical_days');
  });

  it.each([
    ['an unknown status', [{ weekday: 1, status: 'HOLIDAY' }]],
    ['a weekend day', [{ weekday: 6, status: 'REMOTE' }]],
  ])('refuses %s', async (_reason, data) => {
    const { weekRepository } = createRepository(data);

    const result = await weekRepository.getTypicalWeek();

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });
});

describe('saveTypicalWeek', () => {
  it('sends the five choices, Monday first', async () => {
    const { supabaseService, weekRepository } = createRepository(null);
    const typicalWeek = [DayStatus.REMOTE, null, DayStatus.PASSENGER, DayStatus.DRIVER, null];

    const result = await weekRepository.saveTypicalWeek(typicalWeek);

    expect(result.isOk()).toBe(true);
    expect(supabaseService.callRpc).toHaveBeenCalledWith('save_typical_week', {
      p_statuses: ['REMOTE', null, 'PASSENGER', 'DRIVER', null],
    });
  });
});

describe('listDayPlans', () => {
  it('reads one plan per day of the period', async () => {
    const { supabaseService, weekRepository } = createRepository([
      { plan_date: '2026-12-14', status: null, is_exception: false },
      { plan_date: '2026-12-15', status: 'PASSENGER', is_exception: true },
    ]);

    const result = await weekRepository.listDayPlans(MONDAY, FRIDAY);

    expect(result._unsafeUnwrap()).toEqual([
      { date: '2026-12-14', status: null, isException: false },
      { date: '2026-12-15', status: DayStatus.PASSENGER, isException: true },
    ]);
    expect(supabaseService.callRpc).toHaveBeenCalledWith('list_my_day_plans', {
      p_from: '2026-12-14',
      p_to: '2026-12-18',
    });
  });

  it('refuses a day the calendar does not have', async () => {
    const { weekRepository } = createRepository([
      { plan_date: '2026-02-30', status: null, is_exception: false },
    ]);

    const result = await weekRepository.listDayPlans(MONDAY, FRIDAY);

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });
});

describe('getTodayPresence', () => {
  it('reads how many colleagues come and who has no seat, named or not', async () => {
    const { supabaseService, weekRepository } = createRepository([
      {
        colleague_count: 7,
        unseated: [
          { member_id: 'nora', first_name: 'Nora' },
          { member_id: 'former', first_name: null },
        ],
      },
    ]);

    const result = await weekRepository.getTodayPresence();

    expect(result._unsafeUnwrap()).toEqual({
      colleagueCount: 7,
      unseatedColleagues: [
        { memberId: 'nora', firstName: 'Nora' },
        { memberId: 'former', firstName: null },
      ],
    });
    expect(supabaseService.callRpc.mock.calls[0]?.[0]).toBe('get_today_presence');
  });

  it.each([
    ['an answer without a row', []],
    ['a negative count', [{ colleague_count: -1, unseated: [] }]],
    [
      'a colleague without an id',
      [{ colleague_count: 1, unseated: [{ member_id: '', first_name: 'Nora' }] }],
    ],
  ])('refuses %s', async (_reason, data) => {
    const { weekRepository } = createRepository(data);

    const result = await weekRepository.getTodayPresence();

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });
});

describe('setDayPlan', () => {
  it('sends the day and its status', async () => {
    const { supabaseService, weekRepository } = createRepository(null);

    const result = await weekRepository.setDayPlan(FRIDAY, DayStatus.DRIVER);

    expect(result.isOk()).toBe(true);
    expect(supabaseService.callRpc).toHaveBeenCalledWith('set_day_plan', {
      p_date: '2026-12-18',
      p_status: 'DRIVER',
    });
  });

  it.each([
    ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
    ['DAY_PAST', WeekErrorCode.DAY_PAST],
    ['ALREADY_DRIVING', WeekErrorCode.ALREADY_DRIVING],
    ['ALREADY_RIDING', WeekErrorCode.ALREADY_RIDING],
    ['INVALID_DAY', DomainErrorCode.UNEXPECTED],
  ])('reads the server error %s as %s', async (message, code) => {
    const { supabaseService, weekRepository } = createRepository(null);
    supabaseService.callRpc.mockReturnValue(
      errAsync({ kind: SupabaseErrorKind.DATABASE, code: 'P0001', message }),
    );

    const result = await weekRepository.setDayPlan(FRIDAY, DayStatus.REMOTE);

    expect(result._unsafeUnwrapErr()).toEqual({ code });
  });
});
