import { z } from 'zod';

import { CrashEnvironment, type CrashReportingEnv, type RawCrashReportingEnv } from './types';

/**
 * A public key, a host of Sentry and a project number. An old address, which also holds a secret
 * key after the public one, is refused: everything in the app bundle can be extracted.
 */
const DSN_SHAPE = /^https:\/\/[0-9a-f]{32}@(?:[a-z0-9-]+\.)+sentry\.io\/[0-9]+$/;

const crashReportingEnvSchema = z.object({
  dsn: z.string().regex(DSN_SHAPE),
  environment: z.enum(CrashEnvironment).catch(CrashEnvironment.LOCAL),
});

/** A missing or malformed address turns the reports off: it never keeps the app from starting. */
export const parseCrashReportingEnv = (
  raw: RawCrashReportingEnv,
): CrashReportingEnv | undefined => {
  const parsed = crashReportingEnvSchema.safeParse(raw);

  return parsed.success ? parsed.data : undefined;
};

/**
 * Read apart from the rest of the environment: the reports start before it is checked, so that
 * an invalid environment is reported too. Static expressions, for Expo to inline them.
 */
export const readCrashReportingEnv = (): CrashReportingEnv | undefined =>
  parseCrashReportingEnv({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT,
  });
