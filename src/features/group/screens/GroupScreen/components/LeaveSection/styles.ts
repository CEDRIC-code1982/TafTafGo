import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

const ROW_MIN_HEIGHT = 56;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[3],
    },
    title: {
      ...theme.typography.titleM,
      color: theme.color.ink,
    },
    hint: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
    listContainer: {
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.surfaceCard,
    },
    successorContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
      minHeight: ROW_MIN_HEIGHT,
      paddingVertical: theme.space[2],
      paddingHorizontal: theme.space[4],
    },
    separator: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.color.border,
    },
    name: {
      ...theme.typography.bodyStrong,
      flex: 1,
      color: theme.color.ink,
    },
  });
