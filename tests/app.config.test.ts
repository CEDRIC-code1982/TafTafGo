import type { ConfigContext, ExpoConfig } from 'expo/config';
import type { AndroidManifest, ExportedConfig, Mod } from 'expo/config-plugins';

import createAppConfig from '../app.config';
import appJson from '../app.json';

const createContext = (config: ConfigContext['config']): ConfigContext => ({
  projectRoot: '/project',
  staticConfigPath: '/project/app.json',
  packageJsonPath: '/project/package.json',
  config,
});

const STATIC_CONFIG = appJson.expo as ConfigContext['config'];

/** The settings alone, without the changes to the native files attached to them. */
const toSettings = (config: ExpoConfig) => ({ ...config, mods: undefined });

const createManifest = (): AndroidManifest => ({
  manifest: {
    $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
    queries: [],
    application: [{ $: { 'android:name': '.MainApplication' } }],
  },
});

/** Applies the change to the Android manifest, as the native build does. */
const buildManifest = async (config: ExportedConfig) => {
  const changeManifest = config.mods?.android?.manifest as Mod<AndroidManifest> | undefined;
  const built = await changeManifest?.({
    ...config,
    modRequest: {
      projectRoot: '/project',
      platformProjectRoot: '/project/android',
      platform: 'android',
      modName: 'manifest',
      introspect: false,
    },
    modResults: createManifest(),
    modRawConfig: config,
  });

  return built?.modResults.manifest.application?.[0]?.['meta-data'];
};

describe('app.config', () => {
  const previousEnv = process.env;

  beforeEach(() => {
    process.env = { ...previousEnv };
    delete process.env.GOOGLE_SERVICES_JSON;
    delete process.env.SENTRY_ORG;
    delete process.env.SENTRY_PROJECT;
  });

  afterAll(() => {
    process.env = previousEnv;
  });

  it('keeps the settings of app.json on a machine without the Firebase file', () => {
    expect(toSettings(createAppConfig(createContext(STATIC_CONFIG)))).toEqual(STATIC_CONFIG);
  });

  it('ignores an empty variable', () => {
    process.env.GOOGLE_SERVICES_JSON = '';

    expect(toSettings(createAppConfig(createContext(STATIC_CONFIG)))).toEqual(STATIC_CONFIG);
  });

  it('adds the Firebase file to the Android settings, and keeps the rest', () => {
    process.env.GOOGLE_SERVICES_JSON = '/secrets/google-services.json';

    expect(toSettings(createAppConfig(createContext(STATIC_CONFIG)))).toEqual({
      ...STATIC_CONFIG,
      android: {
        ...STATIC_CONFIG.android,
        googleServicesFile: '/secrets/google-services.json',
      },
    });
  });

  it.each([
    ['without the Firebase file', ''],
    ['with the Firebase file', '/secrets/google-services.json'],
  ])('keeps Firebase from registering the phone by itself, %s', async (_case, file) => {
    process.env.GOOGLE_SERVICES_JSON = file;

    const metaData = await buildManifest(createAppConfig(createContext(STATIC_CONFIG)));

    expect(metaData).toEqual([
      {
        $: {
          'android:name': 'firebase_messaging_auto_init_enabled',
          'android:value': 'false',
        },
      },
    ]);
  });

  it('sends the source maps to Sentry when the build names the project, without its token', () => {
    process.env.SENTRY_ORG = 'my-org';
    process.env.SENTRY_PROJECT = 'taftafgo';
    process.env.SENTRY_AUTH_TOKEN = 'sntrys_secret';

    const config = createAppConfig(createContext(STATIC_CONFIG));

    expect(config.plugins).toEqual([
      ...(STATIC_CONFIG.plugins ?? []),
      ['@sentry/react-native/expo', { organization: 'my-org', project: 'taftafgo' }],
    ]);
    expect(JSON.stringify(config)).not.toContain('sntrys_secret');
  });

  it.each([
    ['the project', 'my-org', ''],
    ['the organization', '', 'taftafgo'],
  ])('builds without Sentry when %s is missing', (_case, organization, project) => {
    process.env.SENTRY_ORG = organization;
    process.env.SENTRY_PROJECT = project;

    expect(toSettings(createAppConfig(createContext(STATIC_CONFIG)))).toEqual(STATIC_CONFIG);
  });

  it('keeps the data of the app out of the Android backups', () => {
    expect(createAppConfig(createContext(STATIC_CONFIG)).android?.allowBackup).toBe(false);
  });

  it('removes the Android permissions that the libraries ask for and the app never uses', () => {
    expect(createAppConfig(createContext(STATIC_CONFIG)).android?.blockedPermissions).toEqual([
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ]);
  });

  it('has no iPad version', () => {
    expect(createAppConfig(createContext(STATIC_CONFIG)).ios?.supportsTablet).toBe(false);
  });

  it('tells Apple why the app reads the protected system interfaces', () => {
    const { ios } = createAppConfig(createContext(STATIC_CONFIG));

    expect(ios?.privacyManifests?.NSPrivacyAccessedAPITypes).toEqual([
      {
        NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
        NSPrivacyAccessedAPITypeReasons: ['C617.1'],
      },
      {
        NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime',
        NSPrivacyAccessedAPITypeReasons: ['35F9.1'],
      },
      {
        NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
        NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
      },
    ]);
  });

  it('tells Apple which data the app collects, to work and never to track', () => {
    const manifest = createAppConfig(createContext(STATIC_CONFIG)).ios?.privacyManifests;

    expect(manifest?.NSPrivacyTracking).toBe(false);
    expect(manifest?.NSPrivacyCollectedDataTypes).toEqual(
      [
        { type: 'Name', isLinked: true },
        { type: 'EmailAddress', isLinked: true },
        { type: 'OtherFinancialInfo', isLinked: true },
        { type: 'OtherUserContent', isLinked: true },
        { type: 'UserID', isLinked: true },
        { type: 'DeviceID', isLinked: true },
        // The crash reports do not say who was using the app.
        { type: 'CrashData', isLinked: false },
        { type: 'OtherDiagnosticData', isLinked: false },
      ].map(({ type, isLinked }) => ({
        NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
        NSPrivacyCollectedDataTypeLinked: isLinked,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
      })),
    );
  });

  it('leaves the settings it is given untouched', () => {
    createAppConfig(createContext(STATIC_CONFIG));

    expect(STATIC_CONFIG).not.toHaveProperty('mods');
  });

  it('refuses an app.json without a name', () => {
    expect(() => createAppConfig(createContext({ slug: 'taftafgo' }))).toThrow('app.json');
  });
});
