import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      gap: theme.space[3],
    },
    title: {
      ...theme.typography.eyebrow,
      color: theme.color.inkMuted,
    },
  });
