import { StyleSheet } from 'react-native';

import type { Theme } from '../../types/theme';

const REST_BORDER_WIDTH = 1;
const STRONG_BORDER_WIDTH = 2;
// A code reads in large spaced characters (design/screens/RejoindreGroupe.html).
const CODE_FONT_SIZE = 24;
const CODE_LINE_HEIGHT = 30;
const CODE_LETTER_SPACING = 4.8;
const CODE_MIN_HEIGHT = 60;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[2],
    },
    label: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    input: {
      ...theme.typography.body,
      minHeight: theme.size.controlHeight,
      paddingHorizontal: theme.space[4],
      borderRadius: theme.radius.sm,
      borderWidth: REST_BORDER_WIDTH,
      borderColor: theme.color.borderControl,
      backgroundColor: theme.color.surfaceCard,
      color: theme.color.ink,
    },
    code: {
      ...theme.typography.bodyStrong,
      fontSize: CODE_FONT_SIZE,
      lineHeight: CODE_LINE_HEIGHT,
      letterSpacing: CODE_LETTER_SPACING,
      minHeight: CODE_MIN_HEIGHT,
      textAlign: 'center',
    },
    focused: {
      borderWidth: STRONG_BORDER_WIDTH,
      borderColor: theme.color.primary,
    },
    invalid: {
      borderWidth: STRONG_BORDER_WIDTH,
      borderColor: theme.color.danger,
    },
    disabled: {
      backgroundColor: theme.color.surfaceSunken,
      color: theme.color.inkMuted,
    },
    help: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    error: {
      ...theme.typography.caption,
      color: theme.color.danger,
    },
  });
