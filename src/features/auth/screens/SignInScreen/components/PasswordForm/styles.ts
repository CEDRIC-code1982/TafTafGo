import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      gap: theme.space[4],
    },
  });
