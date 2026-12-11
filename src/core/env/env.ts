import { err, ok, type Result } from 'neverthrow';
import { z } from 'zod';

import { EnvErrorCode, type Env, type EnvError, type RawEnv } from './types';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '10.0.2.2'];
const PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';

const isAllowedSupabaseUrl = (value: string): boolean => {
  const url = new URL(value);

  return url.protocol === 'https:' || LOCAL_HOSTS.includes(url.hostname);
};

/**
 * Everything in the app bundle can be extracted by reverse engineering, so the
 * schema only accepts the Supabase publishable key: a secret key (sb_secret_...)
 * or a legacy JWT key is rejected even if someone puts it in the environment.
 */
const envSchema = z.object({
  supabaseUrl: z
    .url()
    .refine(isAllowedSupabaseUrl, 'must use https (plain http only for a local instance)'),
  supabasePublishableKey: z
    .string()
    .startsWith(PUBLISHABLE_KEY_PREFIX, `must be a publishable key (${PUBLISHABLE_KEY_PREFIX}...)`),
});

export const parseEnv = (raw: RawEnv): Result<Env, EnvError> => {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);

    return err({ code: EnvErrorCode.INVALID_ENV, issues });
  }

  return ok(parsed.data);
};

/**
 * Expo only inlines EXPO_PUBLIC_* variables accessed with a static
 * `process.env.NAME` expression, hence the explicit reads below.
 */
export const readEnv = (): Result<Env, EnvError> =>
  parseEnv({
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
