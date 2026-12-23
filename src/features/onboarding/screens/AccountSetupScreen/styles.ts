import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

const TOP_PADDING = 56;
const BOTTOM_PADDING = 36;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      gap: theme.space[5],
      paddingTop: TOP_PADDING,
      paddingHorizontal: theme.space[5],
      paddingBottom: BOTTOM_PADDING,
      backgroundColor: theme.color.surfaceApp,
    },
    stateContainer: {
      flex: 1,
    },
    skeletonContainer: {
      gap: theme.space[5],
    },
  });
