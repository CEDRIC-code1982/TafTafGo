import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aMonth, anOpenMonth } from '../../utils/settlementFixtures';
import { useCanCreateStatement, useRefreshNotifiedData } from '@/state';
import { DomainErrorCode, NotificationScreen, type LocalMonth } from '@taftafgo/domain/types';

const { groupId, month: DECEMBER } = anOpenMonth();
const NOVEMBER = aMonth('2026-11-01');

describe('useCanCreateStatement', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('asks for the month of the group', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.canCreateStatement.mockReturnValue(okAsync(true));

    const { result } = await renderHook(() => useCanCreateStatement(groupId, NOVEMBER), {
      wrapper,
    });

    await waitFor(() => expect(result.current.data).toBe(true));
    expect(statementService.canCreateStatement).toHaveBeenCalledWith(groupId, NOVEMBER);
  });

  it('keeps each month apart', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.canCreateStatement.mockReturnValue(okAsync(true));

    const { result, rerender } = await renderHook(
      (props: { month: LocalMonth }) => useCanCreateStatement(groupId, props.month),
      { initialProps: { month: NOVEMBER }, wrapper },
    );
    await waitFor(() => expect(result.current.data).toBe(true));
    statementService.canCreateStatement.mockReturnValue(okAsync(false));
    await rerender({ month: DECEMBER });

    await waitFor(() => expect(result.current.data).toBe(false));
    expect(statementService.canCreateStatement).toHaveBeenLastCalledWith(groupId, DECEMBER);
  });

  it('asks again once a notification says that the month is closed', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.canCreateStatement.mockReturnValue(okAsync(false));

    const { result } = await renderHook(
      () => ({
        canCreateStatement: useCanCreateStatement(groupId, NOVEMBER),
        refresh: useRefreshNotifiedData(),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.canCreateStatement.data).toBe(false));
    statementService.canCreateStatement.mockReturnValue(okAsync(true));
    await act(async () => {
      result.current.refresh(NotificationScreen.BALANCES);
    });

    await waitFor(() => expect(result.current.canCreateStatement.data).toBe(true));
  });

  it('exposes the error of the service at once offline', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.canCreateStatement.mockReturnValue(
      errAsync({ code: DomainErrorCode.OFFLINE }),
    );
    onlineManager.setOnline(false);

    const { result } = await renderHook(() => useCanCreateStatement(groupId, NOVEMBER), {
      wrapper,
    });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });

  it('keeps an answer that the phone can write down, next to the closed months', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.canCreateStatement.mockReturnValue(okAsync(true));

    const { result } = await renderHook(
      () => ({
        canCreateStatement: useCanCreateStatement(groupId, NOVEMBER),
        queryClient: useQueryClient(),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.canCreateStatement.data).toBe(true));

    expect(result.current.queryClient.getQueriesData({ queryKey: ['closedMonths'] })).toEqual([
      [['closedMonths', 'statement', groupId, NOVEMBER], true],
    ]);
  });
});
