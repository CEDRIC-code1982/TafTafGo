import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { toSaveErrorMessage } from '@/features/week/screens/TypicalWeekScreen/helper';
import { useTypicalWeekViewModel } from '@/features/week/screens/TypicalWeekScreen/hooks/useTypicalWeekViewModel';
import type { TypicalWeekViewModel } from '@/features/week/screens/TypicalWeekScreen/types';
import { ScreenStatus } from '@/types/screenState';
import { DayStatus, DomainErrorCode } from '@taftafgo/domain/types';
import type { TypicalWeek } from '@taftafgo/domain/types';

const SAVED_WEEK: TypicalWeek = [DayStatus.DRIVER, null, null, null, DayStatus.REMOTE];

const readStatuses = (viewModel: TypicalWeekViewModel) =>
  viewModel.state.status === ScreenStatus.READY
    ? viewModel.state.data.map((day) => day.selectedStatus)
    : [];

const renderViewModel = async () => {
  const accountWrapper = createAccountStateWrapper();
  accountWrapper.weekService.getTypicalWeek.mockReturnValue(okAsync(SAVED_WEEK));
  accountWrapper.weekService.saveTypicalWeek.mockReturnValue(okAsync(undefined));
  const onDone = jest.fn();
  const { result } = await renderHook(() => useTypicalWeekViewModel({ onDone }), {
    wrapper: accountWrapper.wrapper,
  });
  await waitFor(() => expect(result.current.isSubmitDisabled).toBe(false));

  return { ...accountWrapper, onDone, result };
};

describe('useTypicalWeekViewModel', () => {
  it('shows the week saved', async () => {
    const { result } = await renderViewModel();

    expect(readStatuses(result.current)).toEqual(SAVED_WEEK);
    expect(result.current.submitError).toBeNull();
  });

  it('changes the days on the device, then saves them at once', async () => {
    const { onDone, result, weekService } = await renderViewModel();
    const editedWeek = [null, DayStatus.PASSENGER, null, null, DayStatus.REMOTE];

    await act(() => result.current.onSelectStatus(1, DayStatus.DRIVER));
    await act(() => result.current.onSelectStatus(2, DayStatus.PASSENGER));
    expect(readStatuses(result.current)).toEqual(editedWeek);
    expect(weekService.saveTypicalWeek).not.toHaveBeenCalled();

    await act(() => result.current.onSubmit());

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(weekService.saveTypicalWeek).toHaveBeenCalledWith(editedWeek);
  });

  it('shows why the week was not saved, until a day changes', async () => {
    const { onDone, result, weekService } = await renderViewModel();
    weekService.saveTypicalWeek.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(() => result.current.onSubmit());
    await waitFor(() =>
      expect(result.current.submitError).toBe(
        toSaveErrorMessage({ code: DomainErrorCode.OFFLINE }),
      ),
    );
    expect(onDone).not.toHaveBeenCalled();

    await act(() => result.current.onSelectStatus(3, DayStatus.REMOTE));

    await waitFor(() => expect(result.current.submitError).toBeNull());
  });

  it('changes and saves nothing before the week has loaded', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    weekService.getTypicalWeek.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));
    const { result } = await renderHook(() => useTypicalWeekViewModel({ onDone: jest.fn() }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));

    await act(() => result.current.onSelectStatus(1, DayStatus.DRIVER));
    await act(() => result.current.onSubmit());

    expect(result.current.isSubmitDisabled).toBe(true);
    expect(weekService.saveTypicalWeek).not.toHaveBeenCalled();
  });
});
