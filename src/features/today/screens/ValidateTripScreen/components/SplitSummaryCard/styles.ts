import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

// Measures of design/screens/ValiderTrajet.html.
const CARD_RADIUS = 16;
const CARD_VERTICAL_PADDING = 14;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[1],
      paddingVertical: CARD_VERTICAL_PADDING,
      paddingHorizontal: theme.space[4],
      borderRadius: CARD_RADIUS,
      backgroundColor: theme.color.primarySoft,
    },
    text: {
      ...theme.typography.body,
      color: theme.color.ink,
      fontVariant: ['tabular-nums'],
    },
    emphasis: {
      ...theme.typography.bodyStrong,
    },
    explanation: {
      ...theme.typography.body,
      color: theme.color.onPrimarySoft,
    },
  });
