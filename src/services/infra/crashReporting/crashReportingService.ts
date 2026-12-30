import { captureException, init } from '@sentry/react-native';

import { describeOperation, filterEvent } from './eventFilter';
import type { CrashReportingParams, EventFilter } from './types';
import type { ErrorReporter } from '@taftafgo/domain/types';

/**
 * Breadcrumbs keep the console, the requests and the screens seen; the list of modules is of no
 * use to read a crash.
 */
const REMOVED_INTEGRATIONS = ['Breadcrumbs', 'ModulesLoader'];

/** Sends an identical error once per launch: a failing screen may throw at each render. */
const createOnceFilter = (): EventFilter => {
  const sentErrors = new Set<string>();

  return (event, hint) => {
    const cleaned = filterEvent(event, hint);
    if (cleaned === null) {
      return null;
    }

    const key = JSON.stringify([cleaned.fingerprint, cleaned.exception]);
    if (sentErrors.has(key)) {
      return null;
    }
    sentErrors.add(key);

    return cleaned;
  };
};

/** Used without an address to send to, and while developing: nothing leaves the phone. */
export const createSilentReporter = (): ErrorReporter => ({ report: () => undefined });

/**
 * Implements the reports with Sentry, the only file of the app that runs it. Sends the crashes
 * and the unexpected errors, and nothing on what the user does: no trace, session, log, screenshot
 * or breadcrumb.
 *
 * The filter cleans the errors of the JavaScript code. A native crash never goes through it, nor
 * does the report Android makes of an app that no longer answers. Such a report also holds a
 * random id of the installation, the id, the language and the time zone of the phone, and the raw
 * text of the error. Only the cleaning rules of the Sentry project act on them (see the README):
 * they remove the ids, the language and the time zone, and mask addresses and codes in the text.
 *
 * Starts before anything else in the app, so neither the start nor a report may throw.
 */
export const createCrashReportingService = (params: CrashReportingParams): ErrorReporter => {
  try {
    init({
      dsn: params.dsn,
      environment: params.environment,
      beforeSend: createOnceFilter(),
      integrations: (integrations) =>
        integrations.filter(({ name }) => !REMOVED_INTEGRATIONS.includes(name)),
      // What Sentry would attach to a report.
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      enableMemoryIntrospection: false,
      beforeBreadcrumb: () => null,
      maxBreadcrumbs: 0,
      enableActivityLifecycleBreadcrumbs: false,
      enableAppComponentBreadcrumbs: false,
      enableAppLifecycleBreadcrumbs: false,
      enableAutoBreadcrumbTracking: false,
      enableNetworkBreadcrumbs: false,
      enableNetworkEventBreadcrumbs: false,
      enableSystemEventBreadcrumbs: false,
      enableUserInteractionBreadcrumbs: false,
      // What Sentry would send besides the errors.
      // On the iPhone only: Android reports an app that no longer answers along with its crashes.
      enableAppHangTracking: false,
      enableAutoPerformanceTracing: false,
      enableAutoSessionTracking: false,
      enableCaptureFailedRequests: false,
      enableLogs: false,
      enableMetricKit: false,
      enableNativeNagger: false,
      enableWatchdogTerminationTracking: false,
    });
  } catch {
    return createSilentReporter();
  }

  const report: ErrorReporter['report'] = ({ code, operation, detail }) => {
    const error = new Error(describeOperation(operation, detail));
    error.name = code;

    try {
      captureException(error, {
        tags: { code, operation, detail },
        fingerprint: [code, operation, detail].filter((word) => word !== undefined),
      });
    } catch {
      // Nothing to do: the app goes on without this report.
    }
  };

  return { report };
};
