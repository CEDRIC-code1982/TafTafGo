import { StyleSheet, type ColorValue } from 'react-native';

import type { Theme } from '../../../../types/theme';
import { DayStatus } from '@taftafgo/domain/types';

const HAIRLINE_WIDTH = 1;

interface SegmentColors {
  background: ColorValue;
  border: ColorValue;
  label: ColorValue;
}

/** The colours of a picked choice: the ones the passenger and the driver have in the whole app. */
const getSelectedColors = (theme: Theme, status: DayStatus): SegmentColors => {
  switch (status) {
    case DayStatus.REMOTE:
      return {
        background: theme.color.surfaceCard,
        border: theme.color.borderControl,
        label: theme.color.ink,
      };
    case DayStatus.PASSENGER:
      return {
        background: theme.color.primary,
        border: theme.color.primary,
        label: theme.color.onPrimary,
      };
    case DayStatus.DRIVER:
      return {
        background: theme.color.accent,
        border: theme.color.accent,
        label: theme.color.onAccent,
      };
  }
};

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    segmentsContainer: {
      flexDirection: 'row',
      gap: theme.space[1],
      padding: theme.space[1],
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceSunken,
    },
  });

export const getSegmentStyles = (theme: Theme, status: DayStatus, isSelected: boolean) => {
  const colors: SegmentColors = isSelected
    ? getSelectedColors(theme, status)
    : { background: 'transparent', border: 'transparent', label: theme.color.inkMuted };

  return StyleSheet.create({
    segment: {
      flex: 1,
      minHeight: theme.size.touchMin,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.space[1],
      borderWidth: HAIRLINE_WIDTH,
      borderColor: colors.border,
      borderRadius: theme.radius.md,
      backgroundColor: colors.background,
    },
    segmentText: {
      ...theme.typography.label,
      color: colors.label,
      textAlign: 'center',
    },
  });
};
