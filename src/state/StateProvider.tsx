import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createContext, useContext, useState, type ReactNode } from 'react';

import { useRefetchOnAppFocus } from './focus/useRefetchOnAppFocus';
import {
  QUERY_CACHE_BUSTER,
  QUERY_CACHE_MAX_AGE_MS,
  createQueryPersister,
  isQueryPersisted,
} from './persistence/queryPersister';
import type { ServiceContainer } from '../services/serviceContainer';

interface StateProviderProps {
  services: ServiceContainer;
  /** Client to use instead of a new one with default options, e.g. without retries in tests. */
  queryClient?: QueryClient;
  children: ReactNode;
}

const ServicesContext = createContext<ServiceContainer | null>(null);

// A query removed from memory is also removed from the persisted cache: it must stay in
// memory as long as the persisted cache is kept.
const createQueryClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { gcTime: QUERY_CACHE_MAX_AGE_MS } } });

/**
 * Root of the state layer: TanStack Query for server state, plus the service
 * container that query and mutation hooks call (the equivalent of thunks).
 * The query cache is kept on the device, so that the last data shows offline.
 */
export const StateProvider = (props: StateProviderProps) => {
  const [queryClient] = useState(() => props.queryClient ?? createQueryClient());
  const [persister] = useState(() => createQueryPersister(props.services.queryCacheStorage));
  useRefetchOnAppFocus();

  return (
    <ServicesContext.Provider value={props.services}>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: QUERY_CACHE_MAX_AGE_MS,
          buster: QUERY_CACHE_BUSTER,
          dehydrateOptions: { shouldDehydrateQuery: isQueryPersisted },
        }}
      >
        {props.children}
      </PersistQueryClientProvider>
    </ServicesContext.Provider>
  );
};

/** For hooks of the state layer only: presentation never reaches the services directly. */
export const useServices = (): ServiceContainer => {
  const services = useContext(ServicesContext);
  if (services === null) {
    throw new Error('useServices must be used inside StateProvider');
  }

  return services;
};
