import { StyleSheet } from 'react-native';

import type { Theme } from '../types/theme';

// Room for the icon, its label and the space above them (design/screens/Groupe.html); the home
// indicator of the phone comes on top.
const TAB_BAR_HEIGHT = 60;

export const getStyles = (theme: Theme, bottomInset: number) =>
  StyleSheet.create({
    scene: {
      backgroundColor: theme.color.surfaceApp,
    },
    tabBar: {
      height: TAB_BAR_HEIGHT + bottomInset,
      paddingTop: theme.space[2],
      borderTopColor: theme.color.border,
      backgroundColor: theme.color.surfaceCard,
    },
    tabLabel: {
      ...theme.typography.chip,
    },
    tabBadge: {
      backgroundColor: theme.color.accent,
      color: theme.color.onAccent,
    },
  });
