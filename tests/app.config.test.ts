import type { ConfigContext } from 'expo/config';

import createAppConfig from '../app.config';
import appJson from '../app.json';

const createContext = (config: ConfigContext['config']): ConfigContext => ({
  projectRoot: '/project',
  staticConfigPath: '/project/app.json',
  packageJsonPath: '/project/package.json',
  config,
});

const STATIC_CONFIG = appJson.expo as ConfigContext['config'];

describe('app.config', () => {
  const previousFile = process.env.GOOGLE_SERVICES_JSON;

  beforeEach(() => {
    delete process.env.GOOGLE_SERVICES_JSON;
  });

  afterAll(() => {
    if (previousFile !== undefined) {
      process.env.GOOGLE_SERVICES_JSON = previousFile;
    }
  });

  it('leaves app.json as it is on a machine without the Firebase file', () => {
    expect(createAppConfig(createContext(STATIC_CONFIG))).toEqual(STATIC_CONFIG);
  });

  it('ignores an empty variable', () => {
    process.env.GOOGLE_SERVICES_JSON = '';

    expect(createAppConfig(createContext(STATIC_CONFIG))).toEqual(STATIC_CONFIG);
  });

  it('adds the Firebase file to the Android settings, and keeps the rest', () => {
    process.env.GOOGLE_SERVICES_JSON = '/secrets/google-services.json';

    expect(createAppConfig(createContext(STATIC_CONFIG))).toEqual({
      ...STATIC_CONFIG,
      android: {
        ...STATIC_CONFIG.android,
        googleServicesFile: '/secrets/google-services.json',
      },
    });
  });

  it('refuses an app.json without a name', () => {
    expect(() => createAppConfig(createContext({ slug: 'taftafgo' }))).toThrow('app.json');
  });
});
