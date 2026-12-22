import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '../../core/theme';

interface AppMarkProps {
  size: number;
}

// Drawn on a 100 x 100 grid: three dashes running into an arrow head, as on the app icon.
const VIEW_BOX = '0 0 100 100';
const DASH_XS = [14, 32, 50];
const DASH_Y = 46;
const DASH_WIDTH = 12;
const DASH_HEIGHT = 8;
const DASH_RADIUS = 4;
const ARROW_PATH = 'M70 33 L86 50 L70 67';
const ARROW_STROKE_WIDTH = 9;

/** The app's mark, in the accent colour, for screens shown before any data (sign-in). */
export const AppMark = (props: AppMarkProps) => {
  const theme = useTheme();

  return (
    <Svg accessible={false} height={props.size} viewBox={VIEW_BOX} width={props.size}>
      {DASH_XS.map((x) => (
        <Rect
          fill={theme.color.accent}
          height={DASH_HEIGHT}
          key={x}
          rx={DASH_RADIUS}
          width={DASH_WIDTH}
          x={x}
          y={DASH_Y}
        />
      ))}
      <Path
        d={ARROW_PATH}
        fill="none"
        stroke={theme.color.accent}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={ARROW_STROKE_WIDTH}
      />
    </Svg>
  );
};
