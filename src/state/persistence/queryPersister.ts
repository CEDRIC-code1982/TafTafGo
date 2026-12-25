import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { Query } from '@tanstack/react-query';
import type { Persister } from '@tanstack/react-query-persist-client';

import type { StorageService } from '../../services/serviceContainer';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long the query cache stays usable on the device: older, it is dropped at launch. */
export const QUERY_CACHE_MAX_AGE_MS = 7 * DAY_MS;

/**
 * Version of the shape of the cached data. Bump it when the data a query returns changes
 * shape: a cache written by an older version is then dropped instead of being read.
 */
export const QUERY_CACHE_BUSTER = '3';

/** Key of the whole query cache in its device store. */
const QUERY_CACHE_KEY = 'tanstack-query';

/** `meta` of a query whose data must never be written to the device. */
export const NOT_PERSISTED_META = { isPersisted: false } as const;

/**
 * Queries written to the device: those with data, except the ones that opt out. A query whose
 * last refresh failed still has the data loaded before it, and must stay: TanStack Query drops
 * it by default, so that a launch without network would erase the cache of the next one, and the
 * session with it.
 */
export const isQueryPersisted = (query: Query): boolean => {
  return query.meta?.isPersisted !== false && query.state.data !== undefined;
};

/**
 * Persister that writes the query cache to the device store, as JSON. Keeping the cache is a
 * comfort, not a need: when the store fails, reading gives nothing and writing is dropped, and
 * the app keeps working from the network.
 */
export const createQueryPersister = (storage: StorageService): Persister => {
  return createSyncStoragePersister({
    key: QUERY_CACHE_KEY,
    storage: {
      getItem: (key) => storage.readString(key).unwrapOr(null),
      setItem: (key, value) => {
        storage.writeString(key, value);
      },
      removeItem: (key) => {
        storage.remove(key);
      },
    },
  });
};
