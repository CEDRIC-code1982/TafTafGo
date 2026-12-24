import { StyleSheet } from 'react-native';

import type { DiscGeometry } from './helper';
import type { Theme } from '../../../../../../types/theme';

/**
 * Size of the mark on the native splash (expo-splash-screen's imageWidth, in app.json). The
 * scene starts from the same picture: keep the two in step.
 */
export const MARK_SIZE = 200;
/** One unit of the 100 x 100 grid the mark is drawn on. */
export const GRID_UNIT = MARK_SIZE / 100;
/** One pixel of the design, which draws the mark 150 px wide. */
export const DESIGN_PIXEL = MARK_SIZE / 150;

const DASH_TOP = 46;
const DASH_WIDTH = 12;
const DASH_HEIGHT = 8;
const SPEED_LINE_HEIGHT = 3;
const NAME_FONT_SIZE = 34;
const NAME_GAP = 6;
const BEAT_GAP = 2;

export const getStyles = (theme: Theme, disc: DiscGeometry) => {
  const nameScale = (NAME_FONT_SIZE * DESIGN_PIXEL) / theme.typography.titleXl.fontSize;

  return StyleSheet.create({
    mainContainer: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      backgroundColor: theme.color.primary,
    },
    disc: {
      position: 'absolute',
      left: disc.left,
      top: disc.top,
      width: disc.diameter,
      height: disc.diameter,
      borderRadius: disc.diameter / 2,
      backgroundColor: theme.color.accent,
    },
    markContainer: {
      width: MARK_SIZE,
      height: MARK_SIZE,
    },
    dash: {
      position: 'absolute',
      top: DASH_TOP * GRID_UNIT,
      width: DASH_WIDTH * GRID_UNIT,
      height: DASH_HEIGHT * GRID_UNIT,
      borderRadius: (DASH_HEIGHT * GRID_UNIT) / 2,
      backgroundColor: theme.color.accent,
      transformOrigin: 'bottom',
    },
    speedLine: {
      position: 'absolute',
      height: SPEED_LINE_HEIGHT * GRID_UNIT,
      borderRadius: (SPEED_LINE_HEIGHT * GRID_UNIT) / 2,
      backgroundColor: theme.color.accent,
      transformOrigin: 'right',
    },
    // The centre of the arrow head on the grid, not the centre of the mark.
    arrow: {
      ...StyleSheet.absoluteFill,
      transformOrigin: '78% 50%',
    },
    // Out of the flow, so that the mark stays centred as on the native splash.
    nameContainer: {
      position: 'absolute',
      top: MARK_SIZE + NAME_GAP * DESIGN_PIXEL,
      left: 0,
      right: 0,
      flexDirection: 'row',
      justifyContent: 'center',
      gap: BEAT_GAP * DESIGN_PIXEL,
    },
    beat: {
      ...theme.typography.titleXl,
      fontSize: theme.typography.titleXl.fontSize * nameScale,
      lineHeight: theme.typography.titleXl.lineHeight * nameScale,
      letterSpacing: theme.typography.titleXl.letterSpacing * nameScale,
      color: theme.color.onPrimary,
    },
    lastBeat: {
      color: theme.color.accent,
    },
  });
};
