import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// The intro sits low enough on the primary background to leave room for the status bar.
const INTRO_TOP_PADDING = 96;
const SUBTITLE_OPACITY = 0.85;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      backgroundColor: theme.color.primary,
    },
    introContainer: {
      flex: 1,
      gap: theme.space[5],
      paddingTop: INTRO_TOP_PADDING,
      paddingHorizontal: theme.space[6],
    },
    title: {
      ...theme.typography.titleXl,
      color: theme.color.onPrimary,
    },
    subtitle: {
      ...theme.typography.body,
      color: theme.color.onPrimary,
      opacity: SUBTITLE_OPACITY,
    },
    formContainer: {
      gap: theme.space[4],
      paddingTop: theme.space[6],
      paddingHorizontal: theme.space[6],
      paddingBottom: theme.space[8],
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceApp,
    },
    submitContainer: {
      gap: theme.space[4],
    },
    sendError: {
      ...theme.typography.caption,
      color: theme.color.danger,
      textAlign: 'center',
    },
    help: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
      textAlign: 'center',
    },
    sentContainer: {
      gap: theme.space[4],
    },
    sentCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
      paddingVertical: theme.space[3],
      paddingHorizontal: theme.space[4],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.surfaceCard,
      boxShadow: theme.shadow.hairline,
    },
    sentTextContainer: {
      flex: 1,
      gap: theme.space[1],
    },
    sentTitle: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    caption: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
  });
