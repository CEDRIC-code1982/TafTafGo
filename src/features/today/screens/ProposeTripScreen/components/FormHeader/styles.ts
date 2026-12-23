import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

// Measures of design/screens/ProposerTrajet.html.
const TITLE_FONT_SIZE = 26;
const TITLE_LINE_HEIGHT = 30;
const TITLE_LETTER_SPACING = -0.5;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      ...theme.typography.titleXl,
      flexShrink: 1,
      fontSize: TITLE_FONT_SIZE,
      lineHeight: TITLE_LINE_HEIGHT,
      letterSpacing: TITLE_LETTER_SPACING,
      color: theme.color.ink,
    },
    closeButton: {
      width: theme.size.touchMin,
      height: theme.size.touchMin,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.color.surfaceSunken,
    },
  });
