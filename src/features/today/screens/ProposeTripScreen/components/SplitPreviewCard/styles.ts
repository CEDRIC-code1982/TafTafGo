import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

// Measures of design/screens/ProposerTrajet.html.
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
    title: {
      ...theme.typography.eyebrow,
      color: theme.color.onPrimarySoft,
    },
    text: {
      ...theme.typography.body,
      color: theme.color.ink,
    },
    emphasis: {
      ...theme.typography.bodyStrong,
      fontVariant: ['tabular-nums'],
    },
  });
