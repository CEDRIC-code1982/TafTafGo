import { QueryClientProvider, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { err, errAsync, ok, okAsync } from 'neverthrow';
import type { ReactNode } from 'react';

import { createTestQueryClient } from '../utils/fakeServices';
import { combineScreenStates, mapScreenState, toScreenState } from '@/state';
import { toQueryPromise } from '@/state/screenState';
import { ScreenStatus, type ScreenState } from '@/types/screenState';

const OFFLINE = { code: 'offline' };

const createWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = (props: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
  );

  return Wrapper;
};

interface QueryState {
  query: UseQueryResult<string[], unknown>;
  state: ScreenState<string[], unknown>;
}

const renderQueryState = async (
  queryFn: () => Promise<string[]>,
): Promise<{ current: QueryState }> => {
  const view = await renderHook(
    () => {
      const query: UseQueryResult<string[], unknown> = useQuery({ queryKey: ['items'], queryFn });

      return { query, state: toScreenState(query, (items) => items.length === 0) };
    },
    { wrapper: createWrapper() },
  );

  return view.result;
};

const loadThenFail = async () => {
  const queryFn = jest.fn<Promise<string[]>, []>().mockResolvedValueOnce(['a']);
  queryFn.mockRejectedValue(OFFLINE);
  const result = await renderQueryState(queryFn);
  await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.READY));
  await act(async () => {
    await result.current.query.refetch();
  });
  await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));

  return { queryFn, result };
};

describe('toQueryPromise', () => {
  it('resolves with the value of an ok result', async () => {
    await expect(toQueryPromise(ok(3))).resolves.toBe(3);
    await expect(toQueryPromise(okAsync('a'))).resolves.toBe('a');
  });

  it('rejects with the domain error itself', async () => {
    await expect(toQueryPromise(err(OFFLINE))).rejects.toBe(OFFLINE);
    await expect(toQueryPromise(errAsync(OFFLINE))).rejects.toBe(OFFLINE);
  });
});

describe('toScreenState', () => {
  it('is loading until the first data arrives', async () => {
    const result = await renderQueryState(() => new Promise(() => undefined));

    expect(result.current.state).toEqual({ status: ScreenStatus.LOADING });
  });

  it('is empty when the loaded data is empty', async () => {
    const result = await renderQueryState(() => Promise.resolve([]));

    await waitFor(() => expect(result.current.state).toEqual({ status: ScreenStatus.EMPTY }));
  });

  it('is ready with the loaded data', async () => {
    const result = await renderQueryState(() => Promise.resolve(['a']));

    await waitFor(() =>
      expect(result.current.state).toEqual({ status: ScreenStatus.READY, data: ['a'] }),
    );
  });

  it('is an error without cache when nothing was ever loaded', async () => {
    const result = await renderQueryState(() => Promise.reject(OFFLINE));

    await waitFor(() => expect(result.current.state.status).toBe(ScreenStatus.ERROR));
    expect(result.current.state).toEqual(
      expect.objectContaining({ error: OFFLINE, cache: null, retry: expect.any(Function) }),
    );
  });

  it('keeps the data loaded before an error, with the time it was loaded', async () => {
    const { result } = await loadThenFail();

    expect(result.current.state).toEqual(
      expect.objectContaining({
        status: ScreenStatus.ERROR,
        error: OFFLINE,
        cache: { data: ['a'], cachedAt: new Date(result.current.query.dataUpdatedAt) },
      }),
    );
  });

  it('loads again on retry', async () => {
    const { queryFn, result } = await loadThenFail();
    queryFn.mockResolvedValue(['b']);
    const state = result.current.state;

    await act(async () => {
      if (state.status === ScreenStatus.ERROR) {
        state.retry();
      }
    });

    await waitFor(() =>
      expect(result.current.state).toEqual({ status: ScreenStatus.READY, data: ['b'] }),
    );
    expect(queryFn).toHaveBeenCalledTimes(3);
  });
});

describe('mapScreenState', () => {
  const toLength = (items: string[]) => items.length;

  it('converts the data of a ready state', () => {
    expect(mapScreenState({ status: ScreenStatus.READY, data: ['a', 'b'] }, toLength)).toEqual({
      status: ScreenStatus.READY,
      data: 2,
    });
  });

  it('converts the cached data of an error state and keeps its time and retry', () => {
    const cachedAt = new Date(2026, 11, 18, 8, 2);
    const retry = jest.fn();

    const state = mapScreenState(
      { status: ScreenStatus.ERROR, error: OFFLINE, cache: { data: ['a'], cachedAt }, retry },
      toLength,
    );

    expect(state).toEqual({
      status: ScreenStatus.ERROR,
      error: OFFLINE,
      cache: { data: 1, cachedAt },
      retry,
    });
  });

  it('keeps an error state without cache, and the loading and empty states', () => {
    const retry = jest.fn();
    const error = { status: ScreenStatus.ERROR, error: OFFLINE, cache: null, retry } as const;

    expect(mapScreenState(error, toLength)).toEqual(error);
    expect(mapScreenState({ status: ScreenStatus.LOADING }, toLength)).toEqual({
      status: ScreenStatus.LOADING,
    });
    expect(mapScreenState({ status: ScreenStatus.EMPTY }, toLength)).toEqual({
      status: ScreenStatus.EMPTY,
    });
  });
});

describe('combineScreenStates', () => {
  type TextState = ScreenState<string, unknown>;

  const LOADING: TextState = { status: ScreenStatus.LOADING };
  const EMPTY: TextState = { status: ScreenStatus.EMPTY };
  const EARLIER = new Date(2026, 11, 18, 7, 0);
  const LATER = new Date(2026, 11, 18, 8, 0);

  const aReadyState = (data: string): TextState => ({ status: ScreenStatus.READY, data });

  const aFailedState = (cache: { data: string; cachedAt: Date } | null, retry = jest.fn()) => ({
    status: ScreenStatus.ERROR,
    error: OFFLINE,
    cache,
    retry,
  });

  const combine = (first: TextState, second: TextState) =>
    combineScreenStates(first, second, (a, b) => `${a}+${b}`);

  it('is ready once both are', () => {
    expect(combine(aReadyState('a'), aReadyState('b'))).toEqual(aReadyState('a+b'));
  });

  it('waits while either loads, and is empty when nothing loads or fails', () => {
    expect(combine(LOADING, aReadyState('b'))).toEqual(LOADING);
    expect(combine(aReadyState('a'), LOADING)).toEqual(LOADING);
    expect(combine(aReadyState('a'), EMPTY)).toEqual(EMPTY);
  });

  it('fails as soon as one does, without a cache while the other shows nothing', () => {
    expect(combine(aFailedState({ data: 'a', cachedAt: LATER }), LOADING)).toMatchObject({
      status: ScreenStatus.ERROR,
      error: OFFLINE,
      cache: null,
    });
  });

  it('keeps showing both when one failed on its cache, dated from the oldest', () => {
    const failedFirst = aFailedState({ data: 'a', cachedAt: LATER });
    const failedSecond = aFailedState({ data: 'b', cachedAt: EARLIER });

    expect(combine(failedFirst, aReadyState('b'))).toMatchObject({
      cache: { data: 'a+b', cachedAt: LATER },
    });
    expect(combine(failedFirst, failedSecond)).toMatchObject({
      cache: { data: 'a+b', cachedAt: EARLIER },
    });
  });

  it('retries only what failed', () => {
    const retryFirst = jest.fn();
    const retrySecond = jest.fn();
    const both = combine(aFailedState(null, retryFirst), aFailedState(null, retrySecond));
    const onlyFirst = combine(aFailedState(null, retryFirst), aReadyState('b'));

    for (const state of [both, onlyFirst]) {
      if (state.status === ScreenStatus.ERROR) {
        state.retry();
      }
    }

    expect(retryFirst).toHaveBeenCalledTimes(2);
    expect(retrySecond).toHaveBeenCalledTimes(1);
  });
});
