/**
 * ESLint flat config.
 *
 * The rules below enforce the project's coding conventions (see CLAUDE.md,
 * "Conventions de code"). Architecture boundaries are checked separately by
 * dependency-cruiser (`npm run check:arch`).
 */
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

const RESTRICTED_SYNTAX = [
  {
    selector: 'TSEnumDeclaration',
    message: 'No enum: use an `as const` object plus a type of the same name.',
  },
  {
    selector: "CallExpression[callee.property.name='forEach']",
    message: 'No forEach(): use for...of.',
  },
];

/**
 * Cents rule: only splitTripCost (packages/domain/src/trip/helper.ts) may
 * divide an amount. Any other split would round differently and break the
 * guarantee that the shares sum exactly to the price.
 */
const AMOUNT_NAME = '/(price|amount|cents|cost|total|balance)/i';
const AMOUNT_DIVISION_MESSAGE =
  'Only splitTripCost divides an amount (cents rule): call it instead of dividing here.';
const AMOUNT_DIVISION = [
  `BinaryExpression[operator='/'][left.name=${AMOUNT_NAME}]`,
  `BinaryExpression[operator='/'][left.property.name=${AMOUNT_NAME}]`,
  `AssignmentExpression[operator='/='][left.name=${AMOUNT_NAME}]`,
  `AssignmentExpression[operator='/='][left.property.name=${AMOUNT_NAME}]`,
].map((selector) => ({ selector, message: AMOUNT_DIVISION_MESSAGE }));

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['node_modules/', 'coverage/', 'dist/', '.expo/', 'supabase/functions/'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      // Zero-log policy: errors travel as neverthrow Results, never through the console.
      'no-console': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always'],
      'func-style': ['error', 'expression'],
      'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX, ...AMOUNT_DIVISION],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      // The `as const` object + same-name type pattern replaces enums: not a redeclaration.
      '@typescript-eslint/no-redeclare': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: 'return' },
      ],
      'import/order': [
        'error',
        {
          groups: [
            ['builtin', 'external'],
            ['internal', 'parent', 'sibling', 'index'],
          ],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
    },
  },
  {
    // The one place allowed to divide an amount: every other restricted syntax still applies.
    files: ['packages/domain/src/trip/helper.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'packages/*/src/**/*.ts', 'App.tsx', 'index.ts'],
    rules: {
      'import/no-default-export': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/*'],
              message: 'Inside src/, import with relative paths; `@/` is for tests only.',
            },
          ],
        },
      ],
      // Environment variables are read in one place only (src/core/env), validated by Zod.
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message: 'Read configuration through src/core/env only.',
        },
      ],
    },
  },
  {
    files: ['src/core/env/**/*.ts'],
    rules: {
      'no-restricted-properties': 'off',
    },
  },
  {
    files: ['src/**/*.tsx'],
    rules: {
      'max-lines': ['error', { max: 200, skipBlankLines: false, skipComments: false }],
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/src/*', '**/src'],
              message: 'Tests import application code through `@/`.',
            },
          ],
        },
      ],
    },
  },
]);
