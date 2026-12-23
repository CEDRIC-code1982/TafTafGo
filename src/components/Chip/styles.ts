import { StyleSheet } from 'react-native';

import { ChipVariant } from './types';
import type { Theme } from '../../types/theme';

// Vertical padding of the design (5 px): between two steps of the spacing scale.
const CHIP_PADDING_VERTICAL = 5;

export const getStyles = (theme: Theme, variant: ChipVariant) => {
  const isDriver = variant === ChipVariant.DRIVER;

  return StyleSheet.create({
    container: {
      alignSelf: 'flex-start',
      paddingVertical: CHIP_PADDING_VERTICAL,
      paddingHorizontal: theme.space[3],
      borderRadius: theme.radius.pill,
      backgroundColor: isDriver ? theme.color.accent : theme.color.primarySoft,
    },
    label: {
      ...theme.typography.chip,
      color: isDriver ? theme.color.onAccent : theme.color.onPrimarySoft,
    },
  });
};
