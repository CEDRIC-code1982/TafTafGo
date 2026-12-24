import Svg, { Path } from 'react-native-svg';

import { ICON_STROKE_WIDTH, ICON_VIEW_BOX, type TabIconProps } from './types';

/** Two arrows crossing, money going both ways: the « Soldes » tab. */
export const BalancesTabIcon = (props: TabIconProps) => (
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
    <Path d="M7 8h13M17 5l3 3-3 3M17 16H4M7 13l-3 3 3 3" />
  </Svg>
);
