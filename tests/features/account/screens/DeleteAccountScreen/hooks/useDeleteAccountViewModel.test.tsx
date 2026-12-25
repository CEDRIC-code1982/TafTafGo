import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { aGroupDeparture } from '../../../../../utils/accountFixtures';
import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useDeleteAccountViewModel } from '@/features/account/screens/DeleteAccountScreen/hooks/useDeleteAccountViewModel';
import { FR } from '@/locales';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, type GroupDeparture } from '@taftafgo/domain/types';

const renderViewModel = async (departures: GroupDeparture[] = [aGroupDeparture()]) => {
  const state = createAccountStateWrapper();
  state.accountService.previewDeletion.mockReturnValue(okAsync(departures));
  const onDeleted = jest.fn();
  const { result } = await renderHook(() => useDeleteAccountViewModel({ onDeleted }), {
    wrapper: state.wrapper,
  });
  await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));

  return { ...state, onDeleted, result };
};

describe('useDeleteAccountViewModel', () => {
  it('prepares what the deletion does in each group', async () => {
    const { result } = await renderViewModel();

    expect(result.current).toMatchObject({
      state: { data: { groups: [{ id: 'group-1', name: 'Bureau' }] } },
      isDeleting: false,
      error: null,
    });
  });

  it('is ready without a group', async () => {
    const { result } = await renderViewModel([]);

    expect(result.current.state).toEqual({ status: ScreenStatus.READY, data: { groups: [] } });
  });

  it('gives the error of the summary', async () => {
    const state = createAccountStateWrapper();
    state.accountService.previewDeletion.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    const { result } = await renderHook(() => useDeleteAccountViewModel({ onDeleted: jest.fn() }), {
      wrapper: state.wrapper,
    });

    await waitFor(() => {
      expect(result.current.state).toMatchObject({
        status: ScreenStatus.ERROR,
        error: { code: DomainErrorCode.OFFLINE },
      });
    });
  });

  it('deletes the account, then says so', async () => {
    const { accountService, onDeleted, result } = await renderViewModel();

    await act(async () => {
      result.current.onDelete();
    });

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(accountService.deleteMyAccount).toHaveBeenCalledTimes(1);
  });

  it('says why the deletion failed, and nothing is announced', async () => {
    const { accountService, onDeleted, result } = await renderViewModel();
    accountService.deleteMyAccount.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(async () => {
      result.current.onDelete();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.account.offline));
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
