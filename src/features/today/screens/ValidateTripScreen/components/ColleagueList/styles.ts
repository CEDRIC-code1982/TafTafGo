import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

const ROW_MIN_HEIGHT = 60;
const DISABLED_OPACITY = 0.5;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[3],
    },
    title: {
      ...theme.typography.titleM,
      color: theme.color.ink,
    },
    listContainer: {
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.surfaceCard,
    },
    rowContainer: {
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
    disabledRow: {
      opacity: DISABLED_OPACITY,
    },
    nameContainer: {
      flex: 1,
    },
    name: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    note: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    addSymbol: {
      ...theme.typography.titleM,
      color: theme.color.primary,
    },
  });
