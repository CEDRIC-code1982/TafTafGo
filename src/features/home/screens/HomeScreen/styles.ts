import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.space[5],
      backgroundColor: theme.color.surfaceApp,
    },
    dayLabel: {
      ...theme.typography.eyebrow,
      color: theme.color.inkMuted,
    },
    title: {
      ...theme.typography.titleXl,
      marginTop: theme.space[2],
      color: theme.color.ink,
    },
    subtitle: {
      ...theme.typography.body,
      marginTop: theme.space[2],
      color: theme.color.inkMuted,
    },
  });
