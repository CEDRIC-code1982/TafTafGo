import { renderHook, waitFor } from '@testing-library/react-native';
import { okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { useDayPlans } from '@/state';
import { DayStatus } from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-14'), to: aLocalDate('2026-12-25') };

describe('useDayPlans', () => {
  it('gives what is planned over the period', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    const dayPlans = [{ date: PERIOD.from, status: DayStatus.REMOTE, isException: false }];
    weekService.listDayPlans.mockReturnValue(okAsync(dayPlans));

    const { result } = await renderHook(() => useDayPlans(PERIOD), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(dayPlans));
  });

  it('asks nothing until the period is known', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useDayPlans(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(weekService.listDayPlans).not.toHaveBeenCalled();
  });
});
