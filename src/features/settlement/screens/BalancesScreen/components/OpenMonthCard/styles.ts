import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      gap: theme.space[2],
    },
    cardContainer: {
      gap: theme.space[2],
      padding: theme.space[5],
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.primary,
    },
    balanceContainer: {
      gap: theme.space[2],
    },
    eyebrow: {
      ...theme.typography.eyebrow,
      color: theme.color.onPrimary,
    },
    intro: {
      ...theme.typography.body,
      color: theme.color.onPrimary,
    },
    amount: {
      ...theme.typography.amountXl,
      color: theme.color.onPrimary,
    },
    details: {
      ...theme.typography.caption,
      color: theme.color.onPrimary,
    },
  });
