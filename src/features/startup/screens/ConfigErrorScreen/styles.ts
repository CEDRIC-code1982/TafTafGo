import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      justifyContent: 'center',
      padding: theme.space[5],
      backgroundColor: theme.color.surfaceApp,
    },
    title: {
      ...theme.typography.titleL,
      color: theme.color.danger,
    },
    text: {
      ...theme.typography.body,
      marginTop: theme.space[4],
      color: theme.color.ink,
    },
  });
