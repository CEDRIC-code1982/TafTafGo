/**
 * Jest configuration. App tests live in tests/, mirroring src/; each workspace
 * package keeps its own tests in packages/<package>/tests/, mirroring its src/.
 */
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src', '<rootDir>/tests', '<rootDir>/packages'],
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}', '<rootDir>/packages/*/tests/**/*.test.ts'],
  // jest-expo's list (node_modules/jest-expo/jest-preset.js), plus fast-check:
  // since version 5 it ships as ES modules only, which Jest must transform.
  // Keep this in step with jest-expo when upgrading it.
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation|fast-check))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // Workspace packages resolve to their sources, as Metro does through the npm link.
    '^@taftafgo/domain$': '<rootDir>/packages/domain/src/index.ts',
    '^@taftafgo/domain/types$': '<rootDir>/packages/domain/src/types.ts',
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'packages/*/src/**/*.ts',
    '!**/index.ts',
    '!**/types.ts',
  ],
  coverageReporters: ['text-summary', 'lcov'],
  // The domain package holds the business rules (cost split, monthly settlement):
  // it must stay almost fully covered. Other layers are covered by their own tests
  // without a hard floor for now.
  coverageThreshold: {
    './packages/domain/src/': {
      statements: 95,
      branches: 95,
      functions: 95,
      lines: 95,
    },
  },
};
