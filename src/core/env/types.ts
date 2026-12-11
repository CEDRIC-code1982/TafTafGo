export interface Env {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

/** Raw values as Expo inlines them at build time; any of them may be missing. */
export interface RawEnv {
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

export const EnvErrorCode = {
  INVALID_ENV: 'invalidEnv',
} as const;
export type EnvErrorCode = (typeof EnvErrorCode)[keyof typeof EnvErrorCode];

export interface EnvError {
  code: EnvErrorCode;
  /** Names of the invalid fields with the reason; never their values. */
  issues: string[];
}
