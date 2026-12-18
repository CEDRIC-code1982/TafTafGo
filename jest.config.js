/**
 * Jest configuration. App tests live in tests/, mirroring src/; each workspace
 * package keeps its own tests in packages/<package>/tests/, mirroring its src/.
 */
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src', '<rootDir>/tests', '<rootDir>/packages'],
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}', '<rootDir>/packages/*/tests/**/*.test.ts'],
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
