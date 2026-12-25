import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[2],
      padding: theme.space[4],
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    name: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    line: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
