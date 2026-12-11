/** Jest configuration: tests live in tests/, mirroring src/. */
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/index.ts', '!src/**/types.ts'],
  coverageReporters: ['text-summary', 'lcov'],
  // The domain layer holds the business rules (cost split, monthly settlement):
  // it must stay almost fully covered. Other layers are covered by their own tests
  // without a hard floor for now.
  coverageThreshold: {
    './src/services/domain/': {
      statements: 95,
      branches: 95,
      functions: 95,
      lines: 95,
    },
  },
};
