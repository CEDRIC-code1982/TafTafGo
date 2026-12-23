import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { useDayPlans, useSaveTypicalWeek, useTypicalWeek } from '@/state';
import { DayStatus, DomainErrorCode } from '@taftafgo/domain/types';

const PERIOD = { from: aLocalDate('2026-12-14'), to: aLocalDate('2026-12-25') };
const NEW_WEEK = [DayStatus.REMOTE, DayStatus.DRIVER, null, null, null];

const renderSave = async () => {
  const { weekService, wrapper } = createAccountStateWrapper();
  const { result } = await renderHook(
    () => ({
      typicalWeek: useTypicalWeek(),
      dayPlans: useDayPlans(PERIOD),
      save: useSaveTypicalWeek(),
    }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.dayPlans.data).toEqual([]));
  await waitFor(() => expect(result.current.typicalWeek.data).toHaveLength(5));

  return { result, weekService };
};

describe('useSaveTypicalWeek', () => {
  it('saves the week, then reads it and the days it changes again', async () => {
    const { result, weekService } = await renderSave();
    const dayPlans = [{ date: PERIOD.from, status: DayStatus.REMOTE, isException: false }];
    weekService.saveTypicalWeek.mockReturnValue(okAsync(undefined));
    weekService.getTypicalWeek.mockReturnValue(okAsync(NEW_WEEK));
    weekService.listDayPlans.mockReturnValue(okAsync(dayPlans));

    await act(() => result.current.save.mutateAsync(NEW_WEEK));

    expect(weekService.saveTypicalWeek).toHaveBeenCalledWith(NEW_WEEK);
    await waitFor(() => expect(result.current.typicalWeek.data).toEqual(NEW_WEEK));
    await waitFor(() => expect(result.current.dayPlans.data).toEqual(dayPlans));
  });

  it('gives the error of the service', async () => {
    const { result, weekService } = await renderSave();
    weekService.saveTypicalWeek.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(async () => {
      result.current.save.mutate(NEW_WEEK);
    });

    await waitFor(() =>
      expect(result.current.save.error).toEqual({ code: DomainErrorCode.OFFLINE }),
    );
  });
});
