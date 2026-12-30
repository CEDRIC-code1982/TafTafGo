import { readCrashReportingEnv } from '@/core/env';
import { startCrashReporting } from '@/crashReporting';
import { createCrashReportingService, createSilentReporter } from '@/services/infra/crashReporting';

jest.mock('@/core/env', () => ({ readCrashReportingEnv: jest.fn() }));
jest.mock('@/services/infra/crashReporting', () => ({
  createCrashReportingService: jest.fn(() => 'sentry'),
  createSilentReporter: jest.fn(() => 'silent'),
}));

const mockReadCrashReportingEnv = jest.mocked(readCrashReportingEnv);

const ENV = { dsn: 'https://key@o1.ingest.de.sentry.io/2', environment: 'preview' } as const;

const setDevelopment = (isDevelopment: boolean): void => {
  Object.assign(globalThis, { __DEV__: isDevelopment });
};

describe('startCrashReporting', () => {
  const wasDevelopment = __DEV__;

  beforeEach(() => {
    jest.clearAllMocks();
    setDevelopment(false);
  });

  afterAll(() => {
    setDevelopment(wasDevelopment);
  });

  it('starts as soon as the file loads', () => {
    jest.isolateModules(() => {
      const { readCrashReportingEnv: readEnv } =
        jest.requireMock<typeof import('@/core/env')>('@/core/env');
      jest.mocked(readEnv).mockReturnValue(ENV);

      const loaded = jest.requireActual<typeof import('@/crashReporting')>('@/crashReporting');
      const { createCrashReportingService: createService } = jest.requireMock<
        typeof import('@/services/infra/crashReporting')
      >('@/services/infra/crashReporting');

      expect(loaded.errorReporter).toBe('sentry');
      expect(createService).toHaveBeenCalledTimes(1);
      expect(createService).toHaveBeenCalledWith(ENV);
    });
  });

  it('sends the reports of a build that has an address', () => {
    mockReadCrashReportingEnv.mockReturnValue(ENV);

    expect(startCrashReporting()).toBe('sentry');
    expect(createCrashReportingService).toHaveBeenCalledWith(ENV);
  });

  it('sends nothing from a build without an address', () => {
    mockReadCrashReportingEnv.mockReturnValue(undefined);

    expect(startCrashReporting()).toBe('silent');
    expect(createSilentReporter).toHaveBeenCalledTimes(1);
    expect(createCrashReportingService).not.toHaveBeenCalled();
  });

  it('sends nothing while developing, even with an address', () => {
    setDevelopment(true);
    mockReadCrashReportingEnv.mockReturnValue(ENV);

    expect(startCrashReporting()).toBe('silent');
    expect(createCrashReportingService).not.toHaveBeenCalled();
  });
});
