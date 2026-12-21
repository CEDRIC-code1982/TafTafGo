import { StyleSheet } from 'react-native';

import type { Theme } from '../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    block: {
      borderRadius: theme.radius.sm,
      backgroundColor: theme.color.surfaceSunken,
    },
  });
