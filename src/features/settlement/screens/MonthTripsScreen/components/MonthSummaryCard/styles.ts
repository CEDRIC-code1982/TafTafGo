import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[3],
      padding: theme.space[4],
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    lineContainer: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.space[3],
    },
    balanceContainer: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: theme.space[3],
      paddingTop: theme.space[3],
      borderTopWidth: 1,
      borderTopColor: theme.color.border,
    },
    label: {
      ...theme.typography.body,
      flexShrink: 1,
      color: theme.color.inkMuted,
    },
    lineAmount: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    balanceLabel: {
      ...theme.typography.bodyStrong,
      flexShrink: 1,
      color: theme.color.ink,
    },
    balanceAmount: {
      ...theme.typography.amount,
      color: theme.color.ink,
    },
  });
