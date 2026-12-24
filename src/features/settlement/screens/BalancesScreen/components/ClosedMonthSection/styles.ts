import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[3],
    },
    headerContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.space[2],
    },
    title: {
      ...theme.typography.titleM,
      color: theme.color.ink,
    },
    progress: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    empty: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
