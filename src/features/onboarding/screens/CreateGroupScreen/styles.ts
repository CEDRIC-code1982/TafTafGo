import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    warning: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
      textAlign: 'center',
    },
  });
