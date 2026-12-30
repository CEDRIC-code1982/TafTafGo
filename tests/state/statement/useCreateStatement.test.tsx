import { dehydrate, onlineManager, useQueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, ResultAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aClosedMonth } from '../../utils/settlementFixtures';
import { useCreateStatement } from '@/state';
import {
  DomainErrorCode,
  StatementErrorCode,
  type StatementError,
  type StatementRequest,
} from '@taftafgo/domain/types';

const { groupId, month } = aClosedMonth();
const REQUEST: StatementRequest = {
  groupId,
  month,
  employeeName: 'Alix Martin',
  employerName: 'Atelier des Lilas',
  timeZone: 'Europe/Paris',
};

const useStatementAndClient = () => ({
  createStatement: useCreateStatement(),
  queryClient: useQueryClient(),
});

describe('useCreateStatement', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('hands the request over to the service', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useStatementAndClient(), { wrapper });
    await act(() => result.current.createStatement.mutateAsync(REQUEST));

    expect(statementService.createStatement).toHaveBeenCalledTimes(1);
    expect(statementService.createStatement).toHaveBeenCalledWith(REQUEST);
  });

  it('exposes the error of the service', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.createStatement.mockReturnValue(
      errAsync({ code: StatementErrorCode.EMPTY_MONTH }),
    );

    const { result } = await renderHook(() => useStatementAndClient(), { wrapper });
    await act(async () => {
      result.current.createStatement.mutate(REQUEST);
    });

    await waitFor(() =>
      expect(result.current.createStatement.error).toEqual({
        code: StatementErrorCode.EMPTY_MONTH,
      }),
    );
  });

  it('fails at once offline, and never starts again by itself', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.createStatement.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    onlineManager.setOnline(false);

    const { result } = await renderHook(() => useStatementAndClient(), { wrapper });
    await act(async () => {
      result.current.createStatement.mutate(REQUEST);
    });
    await waitFor(() =>
      expect(result.current.createStatement.error).toEqual({ code: DomainErrorCode.OFFLINE }),
    );
    await act(async () => {
      onlineManager.setOnline(true);
      await result.current.queryClient.resumePausedMutations();
    });

    expect(statementService.createStatement).toHaveBeenCalledTimes(1);
  });

  it('never hands the names to the cache written on the phone', async () => {
    const { statementService, wrapper } = createAccountStateWrapper();
    statementService.createStatement.mockReturnValue(
      new ResultAsync<void, StatementError>(new Promise(() => undefined)),
    );
    onlineManager.setOnline(false);

    const { result } = await renderHook(() => useStatementAndClient(), { wrapper });
    await act(async () => {
      result.current.createStatement.mutate(REQUEST);
    });
    await waitFor(() => expect(result.current.createStatement.isPending).toBe(true));

    expect(result.current.createStatement.isPaused).toBe(false);
    expect(dehydrate(result.current.queryClient)).toEqual({ mutations: [], queries: [] });
  });

  it('forgets the names once the screen is gone', async () => {
    const { wrapper } = createAccountStateWrapper();

    const { result, unmount } = await renderHook(() => useStatementAndClient(), { wrapper });
    await act(() => result.current.createStatement.mutateAsync(REQUEST));
    const mutationCache = result.current.queryClient.getMutationCache();
    expect(mutationCache.getAll()).toHaveLength(1);
    await unmount();

    await waitFor(() => expect(mutationCache.getAll()).toHaveLength(0));
  });
});
