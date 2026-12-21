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
