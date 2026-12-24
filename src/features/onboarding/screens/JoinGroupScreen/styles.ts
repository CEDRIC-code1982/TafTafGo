import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

const DIVIDER_THICKNESS = 1;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    dividerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[3],
    },
    dividerLine: {
      flexGrow: 1,
      height: DIVIDER_THICKNESS,
      backgroundColor: theme.color.border,
    },
    dividerLabel: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
    createContainer: {
      gap: theme.space[3],
    },
    createHelp: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
      textAlign: 'center',
    },
    // Pushes the way to « Mon compte » to the bottom of the screen, away from the form.
    footerContainer: {
      flex: 1,
      justifyContent: 'flex-end',
      paddingTop: theme.space[4],
    },
  });
