import { QueryClient } from '@tanstack/react-query';
import { ok } from 'neverthrow';
import type { ReactNode } from 'react';

import type { ServiceContainer, StorageService } from '@/services/serviceContainer';
import { StateProvider } from '@/state';
import { toLocalDate, type Clock, type LocalDate } from '@taftafgo/domain/types';

/** A local date for tests, from a string known to be valid. */
export const aLocalDate = (value: string): LocalDate => {
  return toLocalDate(value)._unsafeUnwrap();
};

/** A device store kept in memory, empty unless entries are given. */
export const createMemoryStorage = (entries: Record<string, string> = {}): StorageService => {
  const values = new Map(Object.entries(entries));

  return {
    readString: (key) => ok(values.get(key) ?? null),
    writeString: (key, value) => {
      values.set(key, value);

      return ok(undefined);
    },
    remove: (key) => {
      values.delete(key);

      return ok(undefined);
    },
  };
};

/**
 * A service container whose ports and services are fakes: only the clock is given, and the
 * query cache store when a test needs one already filled.
 */
export const createFakeServices = (
  clock: Clock,
  queryCacheStorage: StorageService = createMemoryStorage(),
): ServiceContainer => ({
  clock,
  entitlements: { canUse: jest.fn() },
  groupService: { createGroup: jest.fn(), previewGroup: jest.fn(), joinGroup: jest.fn() },
  tripService: { splitCost: jest.fn() },
  queryCacheStorage,
});

/**
 * Query client for tests: errors show at once instead of after three retries, and no garbage
 * collection timer outlives the test.
 */
export const createTestQueryClient = (): QueryClient => {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
};

/** Wrapper for renderHook and render: the real state layer over fake services. */
export const createStateWrapper = (services: ServiceContainer) => {
  const queryClient = createTestQueryClient();
  const StateWrapper = (props: { children: ReactNode }) => (
    <StateProvider queryClient={queryClient} services={services}>
      {props.children}
    </StateProvider>
  );

  return StateWrapper;
};
