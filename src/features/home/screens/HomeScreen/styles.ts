import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing.medium,
      backgroundColor: theme.colors.background,
    },
    title: {
      fontSize: 28,
      fontWeight: '700',
      color: theme.colors.text,
    },
    subtitle: {
      marginTop: theme.spacing.medium,
      fontSize: 16,
      color: theme.colors.text,
    },
  });
