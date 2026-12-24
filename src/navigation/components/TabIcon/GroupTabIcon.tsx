import Svg, { Circle, Path } from 'react-native-svg';

import { ICON_STROKE_WIDTH, ICON_VIEW_BOX, type TabIconProps } from './types';

/** The two colleagues of « Groupe » (design/screens/Groupe.html). */
export const GroupTabIcon = (props: TabIconProps) => (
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
    <Circle cx={9} cy={9} r={3} />
    <Circle cx={16} cy={10} r={2.5} />
    <Path d="M3 19c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5M15 14.5c2.4 0 4.2 1.4 5 4" />
  </Svg>
);
