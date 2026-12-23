import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

// Measures of design/screens/ValiderTrajet.html.
const ROW_MIN_HEIGHT = 60;
const CHECKBOX_SIZE = 24;
const CHECKBOX_RADIUS = 8;
const CHECKBOX_BORDER_WIDTH = 2;
const ABSENT_OPACITY = 0.5;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[3],
    },
    title: {
      ...theme.typography.titleM,
      color: theme.color.ink,
    },
    listContainer: {
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.surfaceCard,
    },
    rowContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
      minHeight: ROW_MIN_HEIGHT,
      paddingVertical: theme.space[2],
      paddingHorizontal: theme.space[4],
    },
    separator: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.color.border,
    },
    nameContainer: {
      flex: 1,
    },
    name: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    absentName: {
      color: theme.color.inkMuted,
    },
    absentAvatar: {
      opacity: ABSENT_OPACITY,
    },
    note: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    checkbox: {
      alignItems: 'center',
      justifyContent: 'center',
      width: CHECKBOX_SIZE,
      height: CHECKBOX_SIZE,
      borderWidth: CHECKBOX_BORDER_WIDTH,
      borderRadius: CHECKBOX_RADIUS,
      borderColor: theme.color.borderControl,
    },
    checkedCheckbox: {
      borderColor: theme.color.primary,
      backgroundColor: theme.color.primary,
    },
  });
