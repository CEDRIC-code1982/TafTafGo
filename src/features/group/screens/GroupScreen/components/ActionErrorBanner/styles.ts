import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      padding: theme.space[3],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.warningBg,
    },
    message: {
      ...theme.typography.body,
      color: theme.color.warningInkStrong,
    },
  });
