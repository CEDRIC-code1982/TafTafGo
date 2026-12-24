import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../types/theme';

// Dashed outline of a free seat, as thick as the ring of a selected card.
const SEAT_BORDER_WIDTH = 2;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      gap: theme.space[3],
      padding: theme.space[4],
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
    },
    selected: {
      boxShadow: theme.shadow.selected,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: theme.space[3],
    },
    driver: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      gap: theme.space[3],
    },
    driverText: {
      flexShrink: 1,
    },
    title: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    times: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
      fontVariant: ['tabular-nums'],
    },
    seats: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: theme.space[2],
    },
    freeSeat: {
      width: theme.size.avatar,
      height: theme.size.avatar,
      borderRadius: theme.radius.pill,
      borderWidth: SEAT_BORDER_WIDTH,
      borderStyle: 'dashed',
      borderColor: theme.color.borderControl,
    },
    seatsLabel: {
      ...theme.typography.caption,
      // Takes the rest of the row, so that the label sits at its right end.
      flexGrow: 1,
      textAlign: 'right',
      color: theme.color.inkMuted,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: theme.space[3],
      paddingTop: theme.space[3],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.color.border,
    },
    cost: {
      ...theme.typography.body,
      flexShrink: 1,
      color: theme.color.inkMuted,
      fontVariant: ['tabular-nums'],
    },
    costEmphasis: {
      ...theme.typography.bodyStrong,
      color: theme.color.ink,
    },
    hint: {
      ...theme.typography.caption,
      color: theme.color.inkMuted,
    },
  });
