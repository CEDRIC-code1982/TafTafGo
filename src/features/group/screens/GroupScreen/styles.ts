import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// The name of the group sits low enough to leave room for the status bar
// (design/screens/Groupe.html).
const TOP_PADDING = 56;
const BOTTOM_PADDING = 36;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      backgroundColor: theme.color.surfaceApp,
    },
    contentContainer: {
      flexGrow: 1,
      gap: theme.space[4],
      paddingTop: TOP_PADDING,
      paddingHorizontal: theme.space[5],
      paddingBottom: BOTTOM_PADDING,
    },
    headerContainer: {
      gap: theme.space[1],
    },
    title: {
      ...theme.typography.titleXl,
      color: theme.color.ink,
    },
    subtitle: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
    actionErrorBanner: {
      padding: theme.space[3],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.warningBg,
    },
    actionErrorText: {
      ...theme.typography.body,
      color: theme.color.warningInkStrong,
    },
    groupContainer: {
      gap: theme.space[5],
    },
  });
