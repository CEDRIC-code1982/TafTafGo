import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import type { ColorToken, Theme } from '../../../../../../types/theme';

// Initials overlap by a quarter of their width, each ringed with the colour of the card.
const AVATAR_OVERLAP = -8;
const AVATAR_RING_WIDTH = 2;
const CARD_PADDING = 18;
const CARD_GAP = 14;
const TITLE_GAP = 2;
const MEMBERS_GAP = 10;

interface AvatarColors {
  background: ColorToken;
  ink: ColorToken;
}

const FIRST_AVATAR_COLORS: AvatarColors = { background: 'primary', ink: 'onPrimary' };

// Avatars take these colours in turn, as in the mockup: primary, accent, then dark.
const AVATAR_COLORS: readonly AvatarColors[] = [
  FIRST_AVATAR_COLORS,
  { background: 'accent', ink: 'ink' },
  { background: 'inverseBg', ink: 'inverseInk' },
];

const toAvatarColors = (index: number): AvatarColors =>
  AVATAR_COLORS[index % AVATAR_COLORS.length] ?? FIRST_AVATAR_COLORS;

export const getStyles = (theme: Theme) =>
  StyleSheet.create({
    mainContainer: {
      gap: CARD_GAP,
      padding: CARD_PADDING,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.color.surfaceCard,
      boxShadow: theme.shadow.attention,
    },
    titleContainer: {
      gap: TITLE_GAP,
    },
    eyebrow: {
      ...theme.typography.chip,
      color: theme.color.inkMuted,
    },
    name: {
      ...theme.typography.titleL,
      color: theme.color.ink,
    },
    membersContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: MEMBERS_GAP,
    },
    avatarsContainer: {
      flexDirection: 'row',
    },
    members: {
      ...theme.typography.caption,
      flexShrink: 1,
      color: theme.color.inkMuted,
    },
    error: {
      ...theme.typography.caption,
      color: theme.color.danger,
    },
  });

/** The circle of the avatar at this position: its colour, and its overlap with the previous one. */
export const getAvatarStyles = (theme: Theme, index: number): ViewStyle => ({
  width: theme.size.avatar,
  height: theme.size.avatar,
  alignItems: 'center',
  justifyContent: 'center',
  marginLeft: index === 0 ? 0 : AVATAR_OVERLAP,
  borderRadius: theme.radius.pill,
  borderWidth: AVATAR_RING_WIDTH,
  borderColor: theme.color.surfaceCard,
  backgroundColor: theme.color[toAvatarColors(index).background],
});

/** The initial inside the avatar at this position, in the ink that reads on its colour. */
export const getInitialStyles = (theme: Theme, index: number): TextStyle => ({
  ...theme.typography.chip,
  color: theme.color[toAvatarColors(index).ink],
});
