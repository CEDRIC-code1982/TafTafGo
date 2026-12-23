import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

// A day button stands a little taller than a touch target (design/screens/ProposerTrajet.html).
const DAY_MIN_HEIGHT = 56;
const HAIRLINE_WIDTH = 1;
const DAY_NUMBER_FONT_SIZE = 16;
const DAY_NUMBER_LINE_HEIGHT = 22;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[2],
    },
    legend: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    daysContainer: {
      flexDirection: 'row',
      gap: theme.space[2],
    },
    dayButton: {
      flex: 1,
      minHeight: DAY_MIN_HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.sm,
    },
    day: {
      borderWidth: HAIRLINE_WIDTH,
      borderColor: theme.color.border,
      backgroundColor: theme.color.surfaceCard,
    },
    selectedDay: {
      backgroundColor: theme.color.primary,
    },
    pastDay: {
      backgroundColor: theme.color.surfaceSunken,
    },
    weekday: {
      ...theme.typography.chip,
      fontFamily: theme.typography.caption.fontFamily,
    },
    dayNumber: {
      ...theme.typography.bodyStrong,
      fontSize: DAY_NUMBER_FONT_SIZE,
      lineHeight: DAY_NUMBER_LINE_HEIGHT,
    },
    dayText: {
      color: theme.color.ink,
    },
    selectedText: {
      color: theme.color.onPrimary,
    },
    pastText: {
      color: theme.color.inkMuted,
    },
  });
