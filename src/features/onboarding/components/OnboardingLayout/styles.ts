import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// The title sits low enough to leave room for the status bar (design/screens/RejoindreGroupe.html).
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
    introContainer: {
      gap: theme.space[2],
    },
    titleContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.space[3],
    },
    title: {
      ...theme.typography.titleXl,
      flexShrink: 1,
      color: theme.color.ink,
    },
    text: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
