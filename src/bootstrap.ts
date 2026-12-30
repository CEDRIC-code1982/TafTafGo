import type { Result } from 'neverthrow';

import { readEnv, type Env, type EnvError } from './core/env';
import { createServiceContainer, type ServiceContainer } from './services/serviceContainer';

export interface AppContext {
  env: Env;
  services: ServiceContainer;
}

/** Validates the configuration, then assembles the services. Runs once at startup. */
export const bootstrap = (): Result<AppContext, EnvError> =>
  readEnv().map((env) => {
    const services = createServiceContainer({ env });

    // A statement shared on Android stays on the phone until now. The app neither waits for the
    // deletion nor reports its failure, which the next launch makes up for.
    void services.statementService.deleteStatements();

    return { env, services };
  });
