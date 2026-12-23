import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// Measures of design/screens/ProposerTrajet.html.
const TITLE_FONT_SIZE = 26;
const TITLE_LINE_HEIGHT = 30;
const TITLE_LETTER_SPACING = -0.5;
const SECTION_GAP = 18;
const BOTTOM_PADDING = 36;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      backgroundColor: theme.color.surfaceApp,
    },
    contentContainer: {
      flexGrow: 1,
      gap: SECTION_GAP,
      paddingTop: theme.space[6],
      paddingHorizontal: theme.space[5],
      paddingBottom: BOTTOM_PADDING,
    },
    headerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      ...theme.typography.titleXl,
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
    timesContainer: {
      flexDirection: 'row',
      gap: theme.space[3],
    },
    timeContainer: {
      flex: 1,
    },
    errorBanner: {
      padding: theme.space[3],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.warningBg,
    },
    errorText: {
      ...theme.typography.body,
      color: theme.color.warningInkStrong,
    },
  });
