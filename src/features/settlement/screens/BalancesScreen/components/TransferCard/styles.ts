import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

const BORDER_WIDTH = 2;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[2],
      padding: theme.space[4],
      borderWidth: BORDER_WIDTH,
      borderColor: 'transparent',
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.surfaceCard,
    },
    dueContainer: {
      borderColor: theme.color.accent,
    },
    summaryContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.space[3],
    },
    parties: {
      ...theme.typography.body,
      flexShrink: 1,
      color: theme.color.ink,
    },
    me: {
      ...theme.typography.bodyStrong,
    },
    amount: {
      ...theme.typography.amount,
      color: theme.color.ink,
    },
    confirmedText: {
      color: theme.color.inkMuted,
    },
    statusContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[1],
    },
    status: {
      ...theme.typography.caption,
      flexShrink: 1,
    },
    dueStatus: {
      color: theme.color.warningInk,
    },
    waitingStatus: {
      color: theme.color.inkMuted,
    },
    confirmedStatus: {
      color: theme.color.success,
    },
    hint: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    errorBanner: {
      padding: theme.space[3],
      borderRadius: theme.radius.sm,
      backgroundColor: theme.color.warningBg,
    },
    errorText: {
      ...theme.typography.body,
      color: theme.color.warningInkStrong,
    },
  });
