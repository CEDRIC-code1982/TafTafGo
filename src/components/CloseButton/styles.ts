import { StyleSheet } from 'react-native';

import type { Theme } from '../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      width: theme.size.touchMin,
      height: theme.size.touchMin,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.color.surfaceSunken,
    },
  });
