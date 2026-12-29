import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    note: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
      textAlign: 'center',
    },
    termsError: {
      ...theme.typography.caption,
      color: theme.color.danger,
      textAlign: 'center',
    },
    // Pushes the way to « Mon compte » to the bottom of the screen, away from the form.
    footerContainer: {
      flex: 1,
      justifyContent: 'flex-end',
      paddingTop: theme.space[4],
    },
  });
