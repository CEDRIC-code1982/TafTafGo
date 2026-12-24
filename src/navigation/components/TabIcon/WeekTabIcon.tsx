import Svg, { Path, Rect } from 'react-native-svg';

import { ICON_STROKE_WIDTH, ICON_VIEW_BOX, type TabIconProps } from './types';

/** A calendar: the « Ma semaine » tab. */
export const WeekTabIcon = (props: TabIconProps) => (
  <Svg
    fill="none"
    height={props.size}
    stroke={props.color}
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={ICON_STROKE_WIDTH}
    viewBox={ICON_VIEW_BOX}
    width={props.size}
  >
    <Rect height={15} rx={3} width={16} x={4} y={5} />
    <Path d="M4 10h16M9 3v4M15 3v4" />
  </Svg>
);
