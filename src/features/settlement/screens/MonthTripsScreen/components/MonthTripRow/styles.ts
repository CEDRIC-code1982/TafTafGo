import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

const ROW_MIN_HEIGHT = 60;
// Wide enough for « MER »: the titles line up whatever the day.
const DAY_WIDTH = 36;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
      minHeight: ROW_MIN_HEIGHT,
      paddingVertical: theme.space[3],
      paddingHorizontal: theme.space[4],
    },
    separator: {
      borderTopWidth: 1,
      borderTopColor: theme.color.border,
    },
    dayContainer: {
      alignItems: 'center',
      minWidth: DAY_WIDTH,
    },
    weekday: {
      ...theme.typography.eyebrow,
      textTransform: 'uppercase',
      color: theme.color.inkMuted,
    },
    dayNumber: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    textContainer: {
      flex: 1,
      gap: theme.space[1],
    },
    title: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    details: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    amount: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    owedAmount: {
      color: theme.color.success,
    },
  });
