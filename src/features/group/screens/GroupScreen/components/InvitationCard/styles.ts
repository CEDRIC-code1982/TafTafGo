import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

// The code is read out over the phone or copied by hand: large and spaced, as in the mockup
// (design/screens/Groupe.html).
const CODE_FONT_SIZE = 26;
const CODE_LINE_HEIGHT = 32;
const CODE_LETTER_SPACING = 4;
const CARD_PADDING = 18;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[2],
    },
    card: {
      gap: theme.space[3],
      padding: CARD_PADDING,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.primary,
    },
    label: {
      ...theme.typography.chip,
      color: theme.color.onPrimary,
    },
    code: {
      ...theme.typography.amount,
      fontSize: CODE_FONT_SIZE,
      lineHeight: CODE_LINE_HEIGHT,
      letterSpacing: CODE_LETTER_SPACING,
      color: theme.color.onPrimary,
    },
    expiredTitle: {
      ...theme.typography.titleM,
      color: theme.color.onPrimary,
    },
    text: {
      ...theme.typography.caption,
      color: theme.color.onPrimary,
    },
  });
