import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// The code is read out over the phone or copied by hand: large and spaced, as in the code field.
const CODE_FONT_SIZE = 30;
const CODE_LINE_HEIGHT = 36;
const CODE_LETTER_SPACING = 6;
const CARD_PADDING = 18;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    codeContainer: {
      alignItems: 'center',
      gap: theme.space[2],
      padding: CARD_PADDING,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
      boxShadow: theme.shadow.attention,
    },
    codeLabel: {
      ...theme.typography.chip,
      color: theme.color.inkMuted,
    },
    code: {
      ...theme.typography.amount,
      fontSize: CODE_FONT_SIZE,
      lineHeight: CODE_LINE_HEIGHT,
      letterSpacing: CODE_LETTER_SPACING,
      color: theme.color.ink,
    },
    expiry: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
  });
