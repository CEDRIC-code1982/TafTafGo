import { CrashEnvironment, parseCrashReportingEnv, readCrashReportingEnv } from '@/core/env';

const PUBLIC_KEY = '0123456789abcdef0123456789abcdef';
const DSN = `https://${PUBLIC_KEY}@o123.ingest.de.sentry.io/456`;

describe('parseCrashReportingEnv', () => {
  it.each([CrashEnvironment.PREVIEW, CrashEnvironment.PRODUCTION])(
    'accepts the address of a project, for a %s build',
    (environment) => {
      expect(parseCrashReportingEnv({ dsn: DSN, environment })).toEqual({ dsn: DSN, environment });
    },
  );

  it.each([undefined, '', 'staging'])('calls the build local when its name is %p', (name) => {
    expect(parseCrashReportingEnv({ dsn: DSN, environment: name })?.environment).toBe('local');
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['not a link', 'sentry'],
    ['not encrypted', DSN.replace('https', 'http')],
    ['sent elsewhere', `https://${PUBLIC_KEY}@example.com/456`],
    ['sent to a host that only looks like Sentry', `https://${PUBLIC_KEY}@notsentry.io/456`],
    ['holding a secret key', `https://${PUBLIC_KEY}:${PUBLIC_KEY}@o123.ingest.de.sentry.io/456`],
    ['without a project', `https://${PUBLIC_KEY}@o123.ingest.de.sentry.io/`],
  ])('turns the reports off with an address %s', (_case, dsn) => {
    expect(parseCrashReportingEnv({ dsn, environment: 'production' })).toBeUndefined();
  });
});

describe('readCrashReportingEnv', () => {
  // The Expo preset keeps the first `process.env` object: change it in place, never replace it.
  const clearVariables = () => {
    delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    delete process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT;
  };

  beforeEach(clearVariables);
  afterEach(clearVariables);

  it('reads the variables of the build', () => {
    process.env.EXPO_PUBLIC_SENTRY_DSN = DSN;
    process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT = 'preview';

    expect(readCrashReportingEnv()).toEqual({ dsn: DSN, environment: 'preview' });
  });

  it('sends no report when the build has no address', () => {
    expect(readCrashReportingEnv()).toBeUndefined();
  });
});
