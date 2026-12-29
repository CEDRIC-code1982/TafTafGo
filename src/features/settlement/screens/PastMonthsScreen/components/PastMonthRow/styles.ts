import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

const ROW_MIN_HEIGHT = 60;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[3],
    },
    headerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
      minHeight: ROW_MIN_HEIGHT,
      paddingVertical: theme.space[3],
      paddingHorizontal: theme.space[4],
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    textContainer: {
      flex: 1,
      gap: theme.space[1],
    },
    title: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    status: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    dueStatus: {
      color: theme.color.warningInk,
    },
    settledStatus: {
      color: theme.color.success,
    },
    amount: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    detailsContainer: {
      gap: theme.space[3],
    },
    note: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
  });
