import type { UseQueryResult } from '@tanstack/react-query';
import type { Result, ResultAsync } from 'neverthrow';

import { ScreenStatus, type ScreenState } from '../types/screenState';

/**
 * Turns a service Result into what a TanStack Query queryFn returns. The query only sees an error
 * through a rejected promise; the rejection carries the domain error itself, so that the query
 * hook still exposes a typed error and nothing is thrown outside the state layer.
 */
export const toQueryPromise = async <T, E>(
  result: Result<T, E> | ResultAsync<T, E>,
): Promise<T> => {
  const settled = await result;

  return settled.match(
    (value) => value,
    (error) => Promise.reject(error),
  );
};

/**
 * Maps a query to the state its screen shows. An error keeps the data loaded before it, with the
 * time it was loaded, so that the screen can still show it greyed out.
 */
export const toScreenState = <D, E>(
  query: UseQueryResult<D, E>,
  isEmpty: (data: D) => boolean,
): ScreenState<D, E> => {
  if (query.isError) {
    const cache =
      query.data === undefined
        ? null
        : { data: query.data, cachedAt: new Date(query.dataUpdatedAt) };

    return {
      status: ScreenStatus.ERROR,
      error: query.error,
      cache,
      retry: () => {
        query.refetch().catch(() => undefined);
      },
    };
  }
  if (query.data === undefined) {
    return { status: ScreenStatus.LOADING };
  }
  if (isEmpty(query.data)) {
    return { status: ScreenStatus.EMPTY };
  }

  return { status: ScreenStatus.READY, data: query.data };
};

/** What a state still has to show: its fresh data, or the cache kept under an error. */
const toShownData = <D, E>(state: ScreenState<D, E>): { data: D; cachedAt: Date | null } | null => {
  if (state.status === ScreenStatus.READY) {
    return { data: state.data, cachedAt: null };
  }
  if (state.status === ScreenStatus.ERROR) {
    return state.cache;
  }

  return null;
};

/**
 * One state for a screen that needs two queries: ready once both are, in error as soon as one is.
 * The error keeps a cache only when both queries still have something to show, dated from the
 * older of the two, and its retry runs again only what failed.
 */
export const combineScreenStates = <A, B, T, E, F>(
  first: ScreenState<A, E>,
  second: ScreenState<B, F>,
  combine: (firstData: A, secondData: B) => T,
): ScreenState<T, E | F> => {
  if (first.status === ScreenStatus.READY && second.status === ScreenStatus.READY) {
    return { status: ScreenStatus.READY, data: combine(first.data, second.data) };
  }

  const states: (ScreenState<A, E> | ScreenState<B, F>)[] = [first, second];
  const failedStates = states.filter((state) => state.status === ScreenStatus.ERROR);
  const failedState = failedStates[0];
  if (failedState !== undefined) {
    const firstShown = toShownData(first);
    const secondShown = toShownData(second);
    const cachedTimes = [firstShown, secondShown].flatMap((shown) =>
      shown === null || shown.cachedAt === null ? [] : [shown.cachedAt.getTime()],
    );
    const cache =
      firstShown === null || secondShown === null
        ? null
        : {
            data: combine(firstShown.data, secondShown.data),
            cachedAt: new Date(Math.min(...cachedTimes)),
          };

    return {
      status: ScreenStatus.ERROR,
      error: failedState.error,
      cache,
      retry: () => {
        for (const state of failedStates) {
          state.retry();
        }
      },
    };
  }
  if (first.status === ScreenStatus.LOADING || second.status === ScreenStatus.LOADING) {
    return { status: ScreenStatus.LOADING };
  }

  return { status: ScreenStatus.EMPTY };
};

/**
 * Converts the data of a screen state, cached data included, so that a ViewModel hands its View
 * values ready to display.
 */
export const mapScreenState = <D, T, E>(
  state: ScreenState<D, E>,
  convert: (data: D) => T,
): ScreenState<T, E> => {
  if (state.status === ScreenStatus.READY) {
    return { status: ScreenStatus.READY, data: convert(state.data) };
  }
  if (state.status === ScreenStatus.ERROR) {
    const cache =
      state.cache === null
        ? null
        : { data: convert(state.cache.data), cachedAt: state.cache.cachedAt };

    return { ...state, cache };
  }

  return state;
};
