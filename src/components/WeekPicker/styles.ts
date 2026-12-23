import { StyleSheet } from 'react-native';

import type { Theme } from '../../types/theme';

const HAIRLINE_WIDTH = 1;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    weeksContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.space[2],
    },
    weekButton: {
      minHeight: theme.size.touchMin,
      justifyContent: 'center',
      paddingHorizontal: theme.space[4],
      borderRadius: theme.radius.pill,
    },
    week: {
      borderWidth: HAIRLINE_WIDTH,
      borderColor: theme.color.border,
      backgroundColor: theme.color.surfaceCard,
    },
    selectedWeek: {
      backgroundColor: theme.color.primary,
    },
    weekText: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    selectedText: {
      ...theme.typography.label,
      color: theme.color.onPrimary,
    },
  });
