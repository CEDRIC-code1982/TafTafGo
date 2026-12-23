import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// The day label sits low enough to leave room for the status bar (design/screens/JourJ.html).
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
    dayLabel: {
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
    actionErrorBanner: {
      padding: theme.space[3],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.warningBg,
    },
    actionErrorText: {
      ...theme.typography.body,
      color: theme.color.warningInkStrong,
    },
    confirmationBanner: {
      padding: theme.space[3],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.primarySoft,
    },
    confirmationText: {
      ...theme.typography.bodyStrong,
      color: theme.color.onPrimarySoft,
    },
    listContainer: {
      gap: theme.space[5],
    },
    sectionContainer: {
      gap: theme.space[3],
    },
    sectionTitle: {
      ...theme.typography.eyebrow,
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
  });
