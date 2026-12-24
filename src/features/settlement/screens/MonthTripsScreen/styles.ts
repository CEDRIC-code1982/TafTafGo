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
    monthContainer: {
      gap: theme.space[4],
    },
    listContainer: {
      overflow: 'hidden',
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    note: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    empty: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
