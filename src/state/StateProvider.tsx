import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useContext, useState, type ReactNode } from 'react';

import type { ServiceContainer } from '../services/serviceContainer';

interface StateProviderProps {
  services: ServiceContainer;
  /** Client to use instead of a new one with default options, e.g. without retries in tests. */
  queryClient?: QueryClient;
  children: ReactNode;
}

const ServicesContext = createContext<ServiceContainer | null>(null);

/**
 * Root of the state layer: TanStack Query for server state, plus the service
 * container that query and mutation hooks call (the equivalent of thunks).
 */
export const StateProvider = (props: StateProviderProps) => {
  const [queryClient] = useState(() => props.queryClient ?? new QueryClient());

  return (
    <ServicesContext.Provider value={props.services}>
      <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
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
