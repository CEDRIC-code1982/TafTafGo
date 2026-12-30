import { readCrashReportingEnv } from './core/env';
import { createCrashReportingService, createSilentReporter } from './services/infra/crashReporting';
import type { ErrorReporter } from '@taftafgo/domain/types';

/** Sends nothing while developing, nor from a build that has no address to send to. */
export const startCrashReporting = (): ErrorReporter => {
  const crashReportingEnv = readCrashReportingEnv();
  if (__DEV__ || crashReportingEnv === undefined) {
    return createSilentReporter();
  }

  return createCrashReportingService(crashReportingEnv);
};

/**
 * Started when this file loads, before the rest of the app and out of the service container: a
 * crash while the services are being assembled must be reported too.
 */
export const errorReporter = startCrashReporting();
