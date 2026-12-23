import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// No header: the title clears the status bar on its own.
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
      gap: theme.space[5],
      paddingTop: TOP_PADDING,
      paddingHorizontal: theme.space[5],
      paddingBottom: BOTTOM_PADDING,
    },
    headerContainer: {
      gap: theme.space[1],
    },
    rangeLabel: {
      ...theme.typography.eyebrow,
      color: theme.color.primary,
    },
    title: {
      ...theme.typography.titleXl,
      color: theme.color.ink,
    },
    subtitle: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
    daysContainer: {
      gap: theme.space[3],
    },
  });
