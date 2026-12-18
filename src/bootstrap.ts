import type { Result } from 'neverthrow';

import { readEnv, type Env, type EnvError } from './core/env';
import { createServiceContainer, type ServiceContainer } from './services/serviceContainer';

export interface AppContext {
  env: Env;
  services: ServiceContainer;
}

/** Validates the configuration, then assembles the services. Runs once at startup. */
export const bootstrap = (): Result<AppContext, EnvError> =>
  readEnv().map((env) => ({ env, services: createServiceContainer({ env }) }));
