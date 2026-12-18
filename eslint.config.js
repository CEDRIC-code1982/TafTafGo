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

/**
 * The domain reads the day through its Clock port, in the time zone of the
 * group: the device clock and its time zone never decide which day it is.
 */
const DEVICE_CLOCK_MESSAGE =
  'The domain never reads the device clock: take a LocalDate from the Clock port.';
const DEVICE_CLOCK = [
  "NewExpression[callee.name='Date']",
  "CallExpression[callee.name='Date']",
  "MemberExpression[object.name='Date'][property.name='now']",
].map((selector) => ({ selector, message: DEVICE_CLOCK_MESSAGE }));

/**
 * A screen asks the Entitlements port whether a feature is open (canUse); it
 * never tests a plan itself, so that the offer can change without the screens.
 */
const PLAN_CHECK = [
  {
    selector: 'Identifier[name=/premium/i]',
    message: 'No plan check in a screen: ask entitlements.canUse(scope, feature) through state/.',
  },
];

/**
 * Design tokens: the app takes every colour, spacing, radius and type style from the theme
 * generated from design/tokens.json (src/core/theme, through useTheme), never from a literal,
 * so that the dark scheme and any token change reach every screen.
 */
const HARD_CODED_DESIGN_MESSAGE =
  'No hard-coded colour, spacing, radius or type style: read it from the theme (useTheme).';
const COLOR_LITERAL = '/^(#[0-9a-f]{3,8}|(rgb|hsl)a?\\(.*)$/i';
const COLOR_KEY = '/[cC]olor$/';
const COLOR_KEPT = '/^(#|rgba?\\(|hsla?\\(|transparent$)/i';
const SPACING_OR_RADIUS_KEY =
  '/^((margin|padding)(Top|Bottom|Left|Right|Horizontal|Vertical|Start|End)?|gap|rowGap|columnGap|border(TopLeft|TopRight|BottomLeft|BottomRight|TopStart|TopEnd|BottomStart|BottomEnd)?Radius)$/';
const TYPE_KEY = '/^(fontFamily|fontSize|fontWeight|lineHeight|letterSpacing)$/';
const HARD_CODED_DESIGN = [
  // Hexadecimal and functional colours, wherever they appear (styles, JSX props).
  `Literal[value=${COLOR_LITERAL}]`,
  // Named colours in a colour property ('white', 'red'), transparent excepted.
  `Property[key.name=${COLOR_KEY}][value.type='Literal'][value.value!=${COLOR_KEPT}]`,
  // Spacing and radii: zero is not a design value.
  `Property[key.name=${SPACING_OR_RADIUS_KEY}][value.type='Literal'][value.value!=0]`,
  `Property[key.name=${SPACING_OR_RADIUS_KEY}][value.type='UnaryExpression']`,
  // Type styles come whole from theme.typography.
  `Property[key.name=${TYPE_KEY}][value.type='Literal']`,
].map((selector) => ({ selector, message: HARD_CODED_DESIGN_MESSAGE }));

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
    files: ['packages/domain/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX, ...AMOUNT_DIVISION, ...DEVICE_CLOCK],
    },
  },
  {
    // The one place allowed to divide an amount: every other restricted syntax still applies.
    files: ['packages/domain/src/trip/helper.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX, ...DEVICE_CLOCK],
    },
  },
  {
    // The theme itself holds the design values, generated from design/tokens.json.
    files: ['src/**/*.{ts,tsx}', 'App.tsx'],
    ignores: ['src/core/theme/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...RESTRICTED_SYNTAX,
        ...AMOUNT_DIVISION,
        ...HARD_CODED_DESIGN,
      ],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...RESTRICTED_SYNTAX,
        ...AMOUNT_DIVISION,
        ...PLAN_CHECK,
        ...HARD_CODED_DESIGN,
      ],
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
