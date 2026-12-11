import type { ColorValue } from 'react-native';

export interface ThemeColors {
  background: ColorValue;
  text: ColorValue;
  error: ColorValue;
}

export interface Theme {
  colors: ThemeColors;
  spacing: {
    medium: number;
  };
}
