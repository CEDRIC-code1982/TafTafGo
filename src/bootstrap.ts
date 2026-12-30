import type { Result } from 'neverthrow';

import { readEnv, type Env, type EnvError } from './core/env';
import { errorReporter } from './crashReporting';
import { createServiceContainer, type ServiceContainer } from './services/serviceContainer';

export interface AppContext {
  env: Env;
  services: ServiceContainer;
}

/** The name of the first invalid field: an issue reads 'field: reason'. */
const reportInvalidEnv = ({ code, issues }: EnvError): void => {
  errorReporter.report({ code, operation: 'readEnv', detail: issues[0]?.split(':')[0] });
};

/** Validates the configuration, then assembles the services. Runs once at startup. */
export const bootstrap = (): Result<AppContext, EnvError> =>
  readEnv()
    .orTee(reportInvalidEnv)
    .map((env) => {
      const services = createServiceContainer({ env });

      // A statement shared on Android stays on the phone until now. The app neither waits for the
      // deletion nor reports its failure, which the next launch makes up for.
      void services.statementService.deleteStatements();

      return { env, services };
    });
