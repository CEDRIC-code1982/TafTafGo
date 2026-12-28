import type { ConfigContext, ExpoConfig } from 'expo/config';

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

  const appConfig: ExpoConfig = { ...config, name, slug };
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  if (googleServicesFile === undefined || googleServicesFile === '') {
    return appConfig;
  }

  return { ...appConfig, android: { ...appConfig.android, googleServicesFile } };
};

export default createAppConfig;
