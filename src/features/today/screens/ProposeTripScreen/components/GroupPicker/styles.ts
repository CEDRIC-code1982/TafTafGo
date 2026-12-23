import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

const HAIRLINE_WIDTH = 1;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[2],
    },
    legend: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    groupsContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.space[2],
    },
    groupButton: {
      minHeight: theme.size.touchMin,
      justifyContent: 'center',
      paddingHorizontal: theme.space[4],
      borderRadius: theme.radius.pill,
    },
    group: {
      borderWidth: HAIRLINE_WIDTH,
      borderColor: theme.color.border,
      backgroundColor: theme.color.surfaceCard,
    },
    selectedGroup: {
      backgroundColor: theme.color.primary,
    },
    groupText: {
      ...theme.typography.label,
      color: theme.color.ink,
    },
    selectedText: {
      ...theme.typography.label,
      color: theme.color.onPrimary,
    },
  });
