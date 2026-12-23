import type { COLOR_SCHEMES, RADIUS, SHADOWS, SIZE, SPACE, TYPOGRAPHY } from '../core/theme/tokens';

export type ColorScheme = keyof typeof COLOR_SCHEMES;

/** A colour role of the design system (primary, ink, surfaceCard…), the same in every scheme. */
export type ColorToken = keyof (typeof COLOR_SCHEMES)[ColorScheme];

export type ShadowToken = keyof (typeof SHADOWS)[ColorScheme];

/** Every colour is a CSS string: the tab bar takes nothing else. */
export type ThemeColors = Readonly<Record<ColorToken, string>>;

/** Box shadows in CSS syntax, for the `boxShadow` style prop. */
export type ThemeShadows = Readonly<Record<ShadowToken, string>>;

/**
 * The design tokens of one colour scheme (design/tokens.json): screens read every colour,
 * spacing, radius, size and type style from here, never from a literal.
 */
export interface Theme {
  scheme: ColorScheme;
  color: ThemeColors;
  shadow: ThemeShadows;
  space: typeof SPACE;
  radius: typeof RADIUS;
  size: typeof SIZE;
  typography: typeof TYPOGRAPHY;
}
