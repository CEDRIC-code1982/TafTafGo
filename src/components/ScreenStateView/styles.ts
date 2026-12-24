import { StyleSheet } from 'react-native';

import type { Theme } from '../../types/theme';

// Cached data stays readable but greyed out while an error is shown (design/screens/Etats.html).
const CACHED_OPACITY = 0.7;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    cacheBanner: {
      marginBottom: theme.space[3],
      paddingHorizontal: theme.space[4],
      paddingVertical: theme.space[2],
      borderRadius: theme.radius.md,
      backgroundColor: theme.color.inverseBg,
    },
    cacheBannerText: {
      ...theme.typography.label,
      color: theme.color.inverseInk,
    },
    cachedContainer: {
      opacity: CACHED_OPACITY,
    },
    errorCard: {
      marginTop: theme.space[3],
      padding: theme.space[5],
      gap: theme.space[2],
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.color.danger,
      backgroundColor: theme.color.surfaceCard,
    },
    errorTitle: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    errorText: {
      ...theme.typography.body,
      color: theme.color.inkMuted,
    },
    retryButton: {
      alignSelf: 'flex-start',
      justifyContent: 'center',
      minHeight: theme.size.touchMin,
      marginTop: theme.space[2],
      paddingHorizontal: theme.space[5],
      borderRadius: theme.radius.pill,
      backgroundColor: theme.color.primary,
    },
    retryLabel: {
      ...theme.typography.label,
      color: theme.color.onPrimary,
    },
  });
