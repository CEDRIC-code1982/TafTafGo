import type { ColorValue } from 'react-native';

/** The icons of the tab bar are drawn on the same 24-point grid, with the same line. */
export const ICON_VIEW_BOX = '0 0 24 24';
export const ICON_STROKE_WIDTH = 2;

/** What the tab bar hands to an icon: the colour tells whether its tab is the open one. */
export interface TabIconProps {
  color: ColorValue;
  size: number;
}
