import Svg, { Circle, Path } from 'react-native-svg';

import { ICON_STROKE_WIDTH, ICON_VIEW_BOX, type TabIconProps } from './types';

/** The car of « Jour J » (design/screens/Groupe.html). */
export const TodayTabIcon = (props: TabIconProps) => (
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
    <Path d="M5 16h14M6 16l1.5-5h9L18 16" />
    <Circle cx={8} cy={18} r={1.5} />
    <Circle cx={16} cy={18} r={1.5} />
  </Svg>
);
