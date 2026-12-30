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

/** The build a report comes from. */
export const CrashEnvironment = {
  /** A build made on the developer's machine, where no variable names it. */
  LOCAL: 'local',
  PREVIEW: 'preview',
  PRODUCTION: 'production',
} as const;
export type CrashEnvironment = (typeof CrashEnvironment)[keyof typeof CrashEnvironment];

export interface CrashReportingEnv {
  /** Address the reports are sent to. Public: it only allows sending, never reading. */
  dsn: string;
  environment: CrashEnvironment;
}

export interface RawCrashReportingEnv {
  dsn?: string;
  environment?: string;
}
