import { useColorScheme } from 'react-native';

import { DARK_THEME, LIGHT_THEME } from './theme';
import type { Theme } from '../../types/theme';

/** The theme of the system colour scheme: dark when the phone is in dark mode, light otherwise. */
export const useTheme = (): Theme => {
  const colorScheme = useColorScheme();

  return colorScheme === 'dark' ? DARK_THEME : LIGHT_THEME;
};
