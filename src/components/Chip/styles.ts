import { StyleSheet } from 'react-native';

import { ChipVariant } from './types';
import type { Theme } from '../../types/theme';

// Vertical padding of the design (5 px): between two steps of the spacing scale.
const CHIP_PADDING_VERTICAL = 5;

const getColors = (theme: Theme, variant: ChipVariant) => {
  switch (variant) {
    case ChipVariant.DRIVER:
      return { background: theme.color.accent, label: theme.color.onAccent };
    case ChipVariant.PASSENGER:
      return { background: theme.color.primarySoft, label: theme.color.onPrimarySoft };
    case ChipVariant.CANCELLED:
      return { background: theme.color.warningBg, label: theme.color.warningInkStrong };
  }
};

export const getStyles = (theme: Theme, variant: ChipVariant) => {
  const colors = getColors(theme, variant);

  return StyleSheet.create({
    container: {
      alignSelf: 'flex-start',
      paddingVertical: CHIP_PADDING_VERTICAL,
      paddingHorizontal: theme.space[3],
      borderRadius: theme.radius.pill,
      backgroundColor: colors.background,
    },
    label: {
      ...theme.typography.chip,
      color: colors.label,
    },
  });
};
