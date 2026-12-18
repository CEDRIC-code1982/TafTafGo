import { COLOR_SCHEMES, RADIUS, SHADOWS, SIZE, SPACE, TYPOGRAPHY } from './tokens';
import type { Theme } from '../../types/theme';

const SCALES = {
  space: SPACE,
  radius: RADIUS,
  size: SIZE,
  typography: TYPOGRAPHY,
};

export const LIGHT_THEME: Theme = {
  scheme: 'light',
  color: COLOR_SCHEMES.light,
  shadow: SHADOWS.light,
  ...SCALES,
};

export const DARK_THEME: Theme = {
  scheme: 'dark',
  color: COLOR_SCHEMES.dark,
  shadow: SHADOWS.dark,
  ...SCALES,
};
