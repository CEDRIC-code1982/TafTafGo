import { captureException, init, type ErrorEvent } from '@sentry/react-native';

import { createCrashReportingService, createSilentReporter } from '@/services/infra/crashReporting';

jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), init: jest.fn() }));

const mockInit = jest.mocked(init);
const mockCaptureException = jest.mocked(captureException);

const PARAMS = { dsn: 'https://key@o1.ingest.de.sentry.io/2', environment: 'preview' };
const DIAGNOSTIC = { code: 'unexpected', operation: 'validate_trip', detail: '23514' };

const createEvent = (value: string): ErrorEvent => ({
  type: undefined,
  exception: { values: [{ type: 'TypeError', value }] },
});

/** The options that the service gives to Sentry. */
const startAndReadOptions = () => {
  createCrashReportingService(PARAMS);
  const options = mockInit.mock.calls[0]?.[0];
  if (options === undefined) {
    throw new Error('Sentry was not started.');
  }

  return options;
};

beforeEach(() => {
  jest.resetAllMocks();
});

describe('createCrashReportingService', () => {
  it('starts Sentry with the address and the name of the build', () => {
    expect(startAndReadOptions()).toMatchObject(PARAMS);
    expect(mockInit).toHaveBeenCalledTimes(1);
  });

  it('turns off everything that is not an error', () => {
    const options = startAndReadOptions();

    expect(options).toMatchObject({
      attachScreenshot: false,
      attachViewHierarchy: false,
      enableAppHangTracking: false,
      enableAutoPerformanceTracing: false,
      enableAutoSessionTracking: false,
      enableCaptureFailedRequests: false,
      enableLogs: false,
      enableMemoryIntrospection: false,
      enableMetricKit: false,
      enableNetworkBreadcrumbs: false,
      enableUserInteractionBreadcrumbs: false,
      enableWatchdogTerminationTracking: false,
      maxBreadcrumbs: 0,
      sendDefaultPii: false,
    });
    expect(options).not.toHaveProperty('tracesSampleRate');
    expect(options).not.toHaveProperty('replaysOnErrorSampleRate');
    expect(options.beforeBreadcrumb?.({ message: 'lea@example.com' }, {})).toBeNull();
  });

  it('removes the breadcrumbs and the list of modules, and keeps the other integrations', () => {
    const { integrations } = startAndReadOptions();
    const names = ['Breadcrumbs', 'DebugMeta', 'ModulesLoader', 'ReactNativeErrorHandlers'];

    const kept =
      typeof integrations === 'function' ? integrations(names.map((name) => ({ name }))) : [];

    expect(kept.map(({ name }) => name)).toEqual(['DebugMeta', 'ReactNativeErrorHandlers']);
  });

  it('cleans each error before it leaves', async () => {
    const { beforeSend } = startAndReadOptions();

    const sent = await beforeSend?.(createEvent('lea@example.com'), {});

    expect(sent?.exception?.values?.[0]?.value).toBe('[removed]');
  });

  it('sends an identical error once, and the other ones', async () => {
    const { beforeSend } = startAndReadOptions();
    const first = "Cannot read property 'price' of undefined";

    expect(await beforeSend?.(createEvent(first), {})).not.toBeNull();
    expect(await beforeSend?.(createEvent(first), {})).toBeNull();
    expect(await beforeSend?.(createEvent('undefined is not a function'), {})).not.toBeNull();
  });

  it('sends nothing of an event that cannot be cleaned', async () => {
    const { beforeSend } = startAndReadOptions();
    const event = { type: undefined, exception: { values: 'x' } } as unknown as ErrorEvent;

    expect(await beforeSend?.(event, {})).toBeNull();
  });

  it('reports an unexpected error under its code, grouped by operation', () => {
    createCrashReportingService(PARAMS).report(DIAGNOSTIC);

    const [error, context] = mockCaptureException.mock.calls[0] ?? [];
    expect(error).toMatchObject({ name: 'unexpected', message: 'validate_trip 23514' });
    expect(context).toEqual({
      tags: DIAGNOSTIC,
      fingerprint: ['unexpected', 'validate_trip', '23514'],
    });
  });

  it('reports an error without a detail', () => {
    createCrashReportingService(PARAMS).report({ code: 'unexpected', operation: 'now' });

    const [error, context] = mockCaptureException.mock.calls[0] ?? [];
    expect(error).toMatchObject({ message: 'now' });
    expect(context).toMatchObject({ fingerprint: ['unexpected', 'now'] });
  });

  it('lets the app start when Sentry does not, and stays silent', () => {
    mockInit.mockImplementation(() => {
      throw new Error('No native module');
    });

    createCrashReportingService(PARAMS).report(DIAGNOSTIC);

    expect(mockCaptureException).not.toHaveBeenCalled();
  });

  it('never fails when a report cannot leave', () => {
    mockCaptureException.mockImplementation(() => {
      throw new Error('Closed');
    });

    expect(() => createCrashReportingService(PARAMS).report(DIAGNOSTIC)).not.toThrow();
  });
});

describe('createSilentReporter', () => {
  it('sends nothing', () => {
    createSilentReporter().report(DIAGNOSTIC);

    expect(mockCaptureException).not.toHaveBeenCalled();
  });
});
