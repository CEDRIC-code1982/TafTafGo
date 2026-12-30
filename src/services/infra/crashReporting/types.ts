import type { ErrorEvent, ReactNativeOptions } from '@sentry/react-native';

export interface CrashReportingParams {
  /** Address the reports are sent to. */
  dsn: string;
  /** The build the reports come from, e.g. 'preview'. */
  environment: string;
}

/** What Sentry gives next to an event. The package does not export the type itself. */
export type EventHint = Parameters<NonNullable<ReactNativeOptions['beforeSend']>>[1];

export type EventFilter = (event: ErrorEvent, hint: EventHint) => ErrorEvent | null;
