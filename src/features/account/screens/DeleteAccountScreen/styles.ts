import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// Room under the last line, clear of the home indicator.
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
      paddingTop: theme.space[6],
      paddingHorizontal: theme.space[5],
      paddingBottom: BOTTOM_PADDING,
    },
    blocksContainer: {
      gap: theme.space[4],
    },
    noteContainer: {
      gap: theme.space[1],
    },
    intro: {
      ...theme.typography.body,
      color: theme.color.ink,
    },
    noteTitle: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    noteText: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
