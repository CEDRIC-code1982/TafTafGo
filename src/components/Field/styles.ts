import { StyleSheet } from 'react-native';

import type { Theme } from '../../types/theme';

const REST_BORDER_WIDTH = 1;
const STRONG_BORDER_WIDTH = 2;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[2],
    },
    label: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    input: {
      ...theme.typography.body,
      minHeight: theme.size.controlHeight,
      paddingHorizontal: theme.space[4],
      borderRadius: theme.radius.sm,
      borderWidth: REST_BORDER_WIDTH,
      borderColor: theme.color.borderControl,
      backgroundColor: theme.color.surfaceCard,
      color: theme.color.ink,
    },
    focused: {
      borderWidth: STRONG_BORDER_WIDTH,
      borderColor: theme.color.primary,
    },
    invalid: {
      borderWidth: STRONG_BORDER_WIDTH,
      borderColor: theme.color.danger,
    },
    disabled: {
      backgroundColor: theme.color.surfaceSunken,
      color: theme.color.inkMuted,
    },
    help: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    error: {
      ...theme.typography.caption,
      color: theme.color.danger,
    },
  });
