import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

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
    errorBanner: {
      padding: theme.space[3],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.warningBg,
    },
    errorText: {
      ...theme.typography.body,
      color: theme.color.warningInkStrong,
    },
    dayContainer: {
      gap: theme.space[5],
    },
    partContainer: {
      gap: theme.space[3],
    },
    partTitle: {
      ...theme.typography.titleM,
      color: theme.color.ink,
    },
    note: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
  });
