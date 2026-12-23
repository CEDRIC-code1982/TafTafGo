import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

const BORDER_WIDTH = 2;
const PAST_OPACITY = 0.6;
const PRESSED_OPACITY = 0.7;
const DAY_COLUMN_WIDTH = 44;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      gap: theme.space[3],
      padding: theme.space[4],
      borderWidth: BORDER_WIDTH,
      borderColor: 'transparent',
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    today: {
      borderColor: theme.color.primary,
    },
    past: {
      opacity: PAST_OPACITY,
    },
    dayContainer: {
      minHeight: theme.size.touchMin,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
    },
    pressed: {
      opacity: PRESSED_OPACITY,
    },
    dateContainer: {
      width: DAY_COLUMN_WIDTH,
      alignItems: 'center',
    },
    weekday: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
      textTransform: 'uppercase',
    },
    dayNumber: {
      ...theme.typography.titleM,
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
    detail: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
