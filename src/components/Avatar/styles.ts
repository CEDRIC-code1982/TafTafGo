import { StyleSheet, type ColorValue } from 'react-native';

import { AvatarSize, AvatarTone } from './types';
import type { Theme } from '../../types/theme';

interface ToneColors {
  background: ColorValue;
  initial: ColorValue;
}

const getToneColors = (theme: Theme, tone: AvatarTone): ToneColors => {
  switch (tone) {
    case AvatarTone.PRIMARY:
      return { background: theme.color.primary, initial: theme.color.onPrimary };
    case AvatarTone.INVERSE:
      return { background: theme.color.inverseBg, initial: theme.color.inverseInk };
    case AvatarTone.ACCENT:
      return { background: theme.color.accent, initial: theme.color.onAccent };
  }
};

export const getStyles = (theme: Theme, size: AvatarSize, tone: AvatarTone) => {
  const colors = getToneColors(theme, tone);
  const diameter = size === AvatarSize.LARGE ? theme.size.avatarLg : theme.size.avatar;
  const typography =
    size === AvatarSize.LARGE ? theme.typography.bodyStrong : theme.typography.eyebrow;

  return StyleSheet.create({
    container: {
      width: diameter,
      height: diameter,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
    },
    initial: {
      ...typography,
      color: colors.initial,
    },
  });
};
