import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

const BACKDROP_OPACITY = 0.5;
// Clears the home indicator of the iPhones that have one.
const BOTTOM_PADDING = 36;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    // The ink of the accent is the one colour that is dark in both schemes, as a veil must be.
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.color.onAccent,
      opacity: BACKDROP_OPACITY,
    },
    sheet: {
      gap: theme.space[4],
      paddingTop: theme.space[5],
      paddingHorizontal: theme.space[5],
      paddingBottom: BOTTOM_PADDING,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    title: {
      ...theme.typography.titleM,
      color: theme.color.ink,
      textAlign: 'center',
    },
    // The wheels measure themselves: they are centred, not stretched.
    picker: {
      alignSelf: 'center',
    },
    // Side by side, or one under the other when a large text size leaves no room for both.
    buttonsContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.space[3],
    },
    buttonContainer: {
      flexGrow: 1,
      flexBasis: 'auto',
    },
  });
