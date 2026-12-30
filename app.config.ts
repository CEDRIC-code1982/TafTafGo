import type { ConfigContext, ExpoConfig } from 'expo/config';
import { AndroidConfig, withAndroidManifest } from 'expo/config-plugins';

/**
 * Firebase registers a phone with Google by itself at the first launch, unless the manifest says
 * otherwise. The app only does it once the user has tapped « Activer »: asking for the push
 * address then registers the phone, without having to turn this back on.
 */
const AUTO_REGISTRATION_KEY = 'firebase_messaging_auto_init_enabled';

const withoutAutoRegistration = (config: ExpoConfig): ExpoConfig =>
  withAndroidManifest(config, (manifestConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(manifestConfig.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      AUTO_REGISTRATION_KEY,
      'false',
    );

    return manifestConfig;
  });

/** An empty variable counts as a missing one. */
const readVariable = (value: string | undefined): string | undefined =>
  value === '' ? undefined : value;

/**
 * Sends the source maps to Sentry during the build, for its reports to show the lines of the code.
 * The build service gives the names below, and the token in SENTRY_AUTH_TOKEN, which Sentry's
 * script reads by itself: never write it here, the settings end up in the app.
 */
const withSourceMapUpload = (config: ExpoConfig): ExpoConfig => {
  const organization = readVariable(process.env.SENTRY_ORG);
  const project = readVariable(process.env.SENTRY_PROJECT);
  if (organization === undefined || project === undefined) {
    return config;
  }

  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['@sentry/react-native/expo', { organization, project }]],
  };
};

/**
 * Completes app.json, which Expo reads first and gives here as `config`.
 *
 * The Firebase file of the Android notifications is not in the repository: the build service
 * holds it and gives its path in GOOGLE_SERVICES_JSON. A build without that variable still
 * works, on a phone that then gets no push address.
 *
 * Expo only reads the default export of this file.
 */
const createAppConfig = ({ config }: ConfigContext): ExpoConfig => {
  const { name, slug } = config;
  if (name === undefined || slug === undefined) {
    throw new Error('app.json must give the name and the slug of the app.');
  }

  // A copy: the change to the manifest is attached to the object it is given.
  const appConfig = withSourceMapUpload(withoutAutoRegistration({ ...config, name, slug }));
  const googleServicesFile = readVariable(process.env.GOOGLE_SERVICES_JSON);
  if (googleServicesFile === undefined) {
    return appConfig;
  }

  return { ...appConfig, android: { ...appConfig.android, googleServicesFile } };
};

export default createAppConfig;
