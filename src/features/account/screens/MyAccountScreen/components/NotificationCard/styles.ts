import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[1],
      padding: theme.space[4],
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    title: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    status: {
      ...theme.typography.body,
      color: theme.color.ink,
    },
    actionContainer: {
      marginTop: theme.space[2],
    },
  });
