import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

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
    title: {
      ...theme.typography.titleXl,
      color: theme.color.ink,
    },
    listContainer: {
      gap: theme.space[6],
    },
  });
