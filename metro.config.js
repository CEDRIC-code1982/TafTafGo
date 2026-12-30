const { getSentryExpoConfig } = require('@sentry/react-native/metro');

// Expo's own configuration, plus an identifier in each bundle: Sentry needs it to turn the
// minified lines of a crash back into the lines of the source files.
module.exports = getSentryExpoConfig(__dirname);
