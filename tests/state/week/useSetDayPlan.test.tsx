import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { useDayPlans, useSetDayPlan } from '@/state';
import { DayStatus, WeekErrorCode } from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-14'), to: aLocalDate('2026-12-25') };
const CHOICE = { date: aLocalDate('2026-12-18'), status: DayStatus.REMOTE };

const renderSetDayPlan = async () => {
  const { weekService, wrapper } = createAccountStateWrapper();
  const { result } = await renderHook(
    () => ({ dayPlans: useDayPlans(PERIOD), setDayPlan: useSetDayPlan() }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.dayPlans.data).toEqual([]));

  return { result, weekService };
};

describe('useSetDayPlan', () => {
  it('saves the choice, then reads the days again', async () => {
    const { result, weekService } = await renderSetDayPlan();
    const dayPlans = [{ ...CHOICE, isException: true }];
    weekService.setDayPlan.mockReturnValue(okAsync(undefined));
    weekService.listDayPlans.mockReturnValue(okAsync(dayPlans));

    await act(() => result.current.setDayPlan.mutateAsync(CHOICE));

    expect(weekService.setDayPlan).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.dayPlans.data).toEqual(dayPlans));
  });

  it('gives the refusal of the service', async () => {
    const { result, weekService } = await renderSetDayPlan();
    weekService.setDayPlan.mockReturnValue(errAsync({ code: WeekErrorCode.DAY_PAST }));

    await act(async () => {
      result.current.setDayPlan.mutate(CHOICE);
    });

    await waitFor(() =>
      expect(result.current.setDayPlan.error).toEqual({ code: WeekErrorCode.DAY_PAST }),
    );
  });
});
