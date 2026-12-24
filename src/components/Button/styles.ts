import { StyleSheet, type ColorValue } from 'react-native';

import { ButtonVariant } from './types';
import type { Theme } from '../../types/theme';

const PRESSED_SCALE = 0.98;
const PRESSED_OPACITY = 0.85;
const DISABLED_OPACITY = 0.38;
const OUTLINE_WIDTH = 2;

interface VariantColors {
  background: ColorValue;
  label: ColorValue;
  border: ColorValue;
}

const getVariantColors = (theme: Theme, variant: ButtonVariant): VariantColors => {
  switch (variant) {
    case ButtonVariant.PRIMARY:
      return {
        background: theme.color.primary,
        label: theme.color.onPrimary,
        border: 'transparent',
      };
    case ButtonVariant.ACCENT:
      return {
        background: theme.color.accent,
        label: theme.color.onAccent,
        border: 'transparent',
      };
    case ButtonVariant.TONAL:
      return {
        background: theme.color.primarySoft,
        label: theme.color.onPrimarySoft,
        border: 'transparent',
      };
    case ButtonVariant.OUTLINE:
      return { background: 'transparent', label: theme.color.primary, border: theme.color.primary };
    case ButtonVariant.TEXT:
      return { background: 'transparent', label: theme.color.primary, border: 'transparent' };
    case ButtonVariant.DANGER:
      return { background: 'transparent', label: theme.color.danger, border: 'transparent' };
  }
};

export const getStyles = (theme: Theme, variant: ButtonVariant) => {
  const colors = getVariantColors(theme, variant);

  return StyleSheet.create({
    container: {
      minHeight: theme.size.controlHeight,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.space[6],
      borderRadius: theme.radius.pill,
      borderWidth: OUTLINE_WIDTH,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    pressed: {
      opacity: PRESSED_OPACITY,
      transform: [{ scale: PRESSED_SCALE }],
    },
    disabled: {
      opacity: DISABLED_OPACITY,
    },
    label: {
      ...theme.typography.bodyStrong,
      color: colors.label,
      textAlign: 'center',
    },
  });
};
