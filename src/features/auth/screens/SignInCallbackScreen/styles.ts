import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      justifyContent: 'center',
      padding: theme.space[6],
      backgroundColor: theme.color.surfaceApp,
    },
    pendingContainer: {
      alignItems: 'center',
      gap: theme.space[3],
    },
    failureContainer: {
      gap: theme.space[4],
    },
    title: {
      ...theme.typography.titleL,
      color: theme.color.ink,
    },
    text: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
