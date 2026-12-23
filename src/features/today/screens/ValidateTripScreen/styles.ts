import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// Measures of design/screens/ValiderTrajet.html.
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
    formContainer: {
      gap: SECTION_GAP,
    },
    note: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
    emptyContainer: {
      gap: theme.space[2],
      paddingVertical: theme.space[6],
    },
    emptyTitle: {
      ...theme.typography.titleM,
      color: theme.color.ink,
    },
    emptyText: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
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
