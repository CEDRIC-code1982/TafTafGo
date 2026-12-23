import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

// Measures of design/screens/ProposerTrajet.html.
const HAIRLINE_WIDTH = 1;
const CARD_RADIUS = 16;
const CARD_PADDING = 10;
const SYMBOL_FONT_SIZE = 22;
const SYMBOL_LINE_HEIGHT = 26;
const VALUE_MIN_WIDTH = 20;
const DISABLED_OPACITY = 0.4;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: CARD_PADDING,
      paddingRight: CARD_PADDING,
      paddingLeft: theme.space[4],
      borderRadius: CARD_RADIUS,
      borderWidth: HAIRLINE_WIDTH,
      borderColor: theme.color.border,
      backgroundColor: theme.color.surfaceCard,
    },
    label: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    stepperContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
    },
    stepButton: {
      width: theme.size.touchMin,
      height: theme.size.touchMin,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.color.primarySoft,
    },
    disabledStepButton: {
      opacity: DISABLED_OPACITY,
    },
    stepSymbol: {
      ...theme.typography.bodyStrong,
      fontSize: SYMBOL_FONT_SIZE,
      lineHeight: SYMBOL_LINE_HEIGHT,
      color: theme.color.onPrimarySoft,
    },
    value: {
      // Tabular digits at the size of a small title.
      ...theme.typography.amount,
      fontSize: theme.typography.titleM.fontSize,
      lineHeight: theme.typography.titleM.lineHeight,
      minWidth: VALUE_MIN_WIDTH,
      textAlign: 'center',
      color: theme.color.ink,
    },
  });
