import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      justifyContent: 'center',
      padding: theme.spacing.medium,
      backgroundColor: theme.colors.background,
    },
    title: {
      fontSize: 22,
      fontWeight: '700',
      color: theme.colors.error,
    },
    text: {
      marginTop: theme.spacing.medium,
      color: theme.colors.text,
    },
  });
