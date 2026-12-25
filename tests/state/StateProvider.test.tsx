import { QueryClient, dehydrate, useQuery } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import {
  createFakeServices,
  createMemoryStorage,
  createTestQueryClient,
} from '../utils/fakeServices';
import type { StorageService } from '@/services/serviceContainer';
import {
  createQueryPersister,
  NOT_PERSISTED_META,
  QUERY_CACHE_BUSTER,
} from '@/state/persistence/queryPersister';
import { StateProvider, useServices } from '@/state/StateProvider';

const GREETING_KEY = ['greeting'];

const TWO_DAYS_AGO_MS = Date.now() - 2 * 24 * 60 * 60 * 1000;

/** Writes to the store a cache that holds one query, as the app left it at its last run. */
const persistGreeting = async (storage: StorageService, buster: string) => {
  const previousRun = new QueryClient();
  previousRun.setQueryData(GREETING_KEY, 'hello', { updatedAt: TWO_DAYS_AGO_MS });
  const persister = createQueryPersister(storage);
  // The persister writes at most once a second: fake timers flush the pending write.
  jest.useFakeTimers();
  await persister.persistClient({
    buster,
    timestamp: Date.now(),
    clientState: dehydrate(previousRun),
  });
  jest.runAllTimers();
  jest.useRealTimers();
};

const createWrapper = (storage: StorageService) => {
  const services = createFakeServices({ today: jest.fn() }, storage);
  const queryClient = createTestQueryClient();
  const Wrapper = (props: { children: ReactNode }) => (
    <StateProvider queryClient={queryClient} services={services}>
      {props.children}
    </StateProvider>
  );

  return Wrapper;
};

const useOfflineGreeting = () =>
  useQuery({ queryKey: GREETING_KEY, queryFn: () => Promise.reject(new Error('offline')) });

/** Opens the app without network, waits until the failure is written to the store, closes it. */
const runOfflineLaunch = async (storage: StorageService) => {
  const cacheBefore = storage.readString('tanstack-query')._unsafeUnwrap();
  const launch = await renderHook(() => useOfflineGreeting(), { wrapper: createWrapper(storage) });
  await waitFor(() => expect(launch.result.current.status).toBe('error'));
  // The persister writes at most once a second.
  await waitFor(
    () => expect(storage.readString('tanstack-query')._unsafeUnwrap()).not.toBe(cacheBefore),
    { timeout: 3000 },
  );
  await launch.unmount();
};

describe('StateProvider', () => {
  it('shows the cache of the last run, with its date, when the network fails', async () => {
    const storage = createMemoryStorage();
    await persistGreeting(storage, QUERY_CACHE_BUSTER);

    const { result } = await renderHook(() => useOfflineGreeting(), {
      wrapper: createWrapper(storage),
    });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.data).toBe('hello');
    expect(result.current.dataUpdatedAt).toBe(TWO_DAYS_AGO_MS);
  });

  it('drops a cache written for an older shape of the data', async () => {
    const storage = createMemoryStorage();
    await persistGreeting(storage, '0');

    const { result } = await renderHook(() => useOfflineGreeting(), {
      wrapper: createWrapper(storage),
    });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.data).toBeUndefined();
  });

  it('still shows the cache at a second launch in a row without network', async () => {
    const storage = createMemoryStorage();
    await persistGreeting(storage, QUERY_CACHE_BUSTER);
    await runOfflineLaunch(storage);

    const { result } = await renderHook(() => useOfflineGreeting(), {
      wrapper: createWrapper(storage),
    });

    await waitFor(() => expect(result.current.data).toBe('hello'));
    expect(result.current.dataUpdatedAt).toBe(TWO_DAYS_AGO_MS);
  });

  it('refreshes the cache once the network is back, after a launch without it', async () => {
    const storage = createMemoryStorage();
    await persistGreeting(storage, QUERY_CACHE_BUSTER);
    await runOfflineLaunch(storage);

    const { result } = await renderHook(
      () => useQuery({ queryKey: GREETING_KEY, queryFn: () => 'hello again' }),
      { wrapper: createWrapper(storage) },
    );

    await waitFor(() => expect(result.current.data).toBe('hello again'));
    expect(result.current.status).toBe('success');
  });

  it('never writes to the device a query that opts out of the cache', async () => {
    const storage = createMemoryStorage();
    await renderHook(
      () => [
        useQuery({ queryKey: ['kept'], queryFn: () => 'kept data' }),
        useQuery({
          queryKey: ['private'],
          queryFn: () => 'private data',
          meta: NOT_PERSISTED_META,
        }),
      ],
      { wrapper: createWrapper(storage) },
    );

    // The persister writes at most once a second.
    await waitFor(
      () => expect(storage.readString('tanstack-query')._unsafeUnwrap()).toContain('kept data'),
      { timeout: 3000 },
    );

    expect(storage.readString('tanstack-query')._unsafeUnwrap()).not.toContain('private data');
  });

  it('gives the services to the hooks of the state layer', async () => {
    const storage = createMemoryStorage();

    const { result } = await renderHook(() => useServices(), { wrapper: createWrapper(storage) });

    expect(result.current.queryCacheStorage).toBe(storage);
  });
});
