import { useWindowDimensions, View, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { toDiscGeometry } from './helper';
import { DESIGN_PIXEL, getStyles, GRID_UNIT, MARK_SIZE } from './styles';
import {
  ARROW_EASING,
  ARROW_TRACKS,
  BEAT_DELAYS_MS,
  BEAT_TRACKS,
  DASH_DELAYS_MS,
  DASH_TRACKS,
  DISC_EASING,
  DISC_TRACK,
  EASE_IN_OUT,
  SPEED_LINE_TRACKS,
} from './timeline';
import { sampleKeyframes } from '../../../../../../core/motion';
import { LIGHT_THEME } from '../../../../../../core/theme';

const SCOPE = 'splash';

// The mark, on its 100 x 100 grid (see components/AppMark, whose picture it must match).
const VIEW_BOX = '0 0 100 100';
const ARROW_PATH = 'M70 33 L86 50 L70 67';
const ARROW_STROKE_WIDTH = 9;
const DASHES = [
  { x: 14, delayMs: DASH_DELAYS_MS[0] },
  { x: 32, delayMs: DASH_DELAYS_MS[1] },
  { x: 50, delayMs: DASH_DELAYS_MS[2] },
];
const SPEED_LINES = [
  { x: 40, y: 36, width: 24 },
  { x: 44, y: 61, width: 20 },
];
// The name of the app, said at the pace of the dashes: a brand, never translated.
const BEATS = [
  { id: 'first', text: 'Taf', delayMs: BEAT_DELAYS_MS[0], isLast: false },
  { id: 'second', text: 'Taf', delayMs: BEAT_DELAYS_MS[1], isLast: false },
  { id: 'last', text: 'Go', delayMs: BEAT_DELAYS_MS[2], isLast: true },
];
// The disc bursts from just ahead of the tip of the arrow head, while it shoots off.
const DISC_CENTER_X = 97;

type SplashStyles = ReturnType<typeof getStyles>;

interface PartProps {
  clock: SharedValue<number>;
  styles: SplashStyles;
}

const Dash = (props: PartProps & { x: number; delayMs: number }) => {
  const { clock, delayMs } = props;
  const animatedStyle = useAnimatedStyle(() => {
    const time = clock.get() - delayMs;

    return {
      opacity: sampleKeyframes(time, DASH_TRACKS.opacity, EASE_IN_OUT),
      transform: [
        { translateX: sampleKeyframes(time, DASH_TRACKS.translateX, EASE_IN_OUT) * GRID_UNIT },
        { translateY: sampleKeyframes(time, DASH_TRACKS.translateY, EASE_IN_OUT) * GRID_UNIT },
        { scaleX: sampleKeyframes(time, DASH_TRACKS.scaleX, EASE_IN_OUT) },
        { scaleY: sampleKeyframes(time, DASH_TRACKS.scaleY, EASE_IN_OUT) },
      ],
    };
  });

  return (
    <Animated.View style={[props.styles.dash, { left: props.x * GRID_UNIT }, animatedStyle]} />
  );
};

const SpeedLine = (props: PartProps & { x: number; y: number; width: number }) => {
  const { clock } = props;
  const place = {
    left: props.x * GRID_UNIT,
    top: props.y * GRID_UNIT,
    width: props.width * GRID_UNIT,
  };
  const animatedStyle = useAnimatedStyle(() => {
    const time = clock.get();

    return {
      opacity: sampleKeyframes(time, SPEED_LINE_TRACKS.opacity, EASE_IN_OUT),
      transform: [
        {
          translateX: sampleKeyframes(time, SPEED_LINE_TRACKS.translateX, EASE_IN_OUT) * GRID_UNIT,
        },
        { scaleX: sampleKeyframes(time, SPEED_LINE_TRACKS.scaleX, EASE_IN_OUT) },
      ],
    };
  });

  return <Animated.View style={[props.styles.speedLine, place, animatedStyle]} />;
};

const Arrow = (props: PartProps) => {
  const { clock } = props;
  const animatedStyle = useAnimatedStyle(() => {
    const time = clock.get();

    return {
      opacity: sampleKeyframes(time, ARROW_TRACKS.opacity, ARROW_EASING),
      transform: [
        { translateX: sampleKeyframes(time, ARROW_TRACKS.translateX, ARROW_EASING) * GRID_UNIT },
        { scaleX: sampleKeyframes(time, ARROW_TRACKS.scaleX, ARROW_EASING) },
      ],
    };
  });

  return (
    <Animated.View style={[props.styles.arrow, animatedStyle]}>
      <Svg height={MARK_SIZE} viewBox={VIEW_BOX} width={MARK_SIZE}>
        <Path
          d={ARROW_PATH}
          fill="none"
          stroke={LIGHT_THEME.color.accent}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={ARROW_STROKE_WIDTH}
        />
      </Svg>
    </Animated.View>
  );
};

const Beat = (props: PartProps & { text: string; delayMs: number; textStyle?: TextStyle }) => {
  const { clock, delayMs } = props;
  const animatedStyle = useAnimatedStyle(() => {
    const time = clock.get() - delayMs;

    return {
      opacity: sampleKeyframes(time, BEAT_TRACKS.opacity, EASE_IN_OUT),
      transform: [
        { translateY: sampleKeyframes(time, BEAT_TRACKS.translateY, EASE_IN_OUT) * DESIGN_PIXEL },
        { scale: sampleKeyframes(time, BEAT_TRACKS.scale, EASE_IN_OUT) },
      ],
    };
  });

  return (
    <Animated.Text
      allowFontScaling={false}
      style={[props.styles.beat, props.textStyle, animatedStyle]}
    >
      {props.text}
    </Animated.Text>
  );
};

interface SplashSceneProps {
  /** Milliseconds since the scene started; 0 shows the very picture of the native splash. */
  clock: SharedValue<number>;
}

/**
 * The scene of the splash (design/screens/SplashB.html): the dashes bounce at the pace of the
 * name, the arrow head takes a run-up and a disc covers the screen. It keeps the light palette
 * in the dark scheme too, as the native splash it takes over from has a single one.
 */
export const SplashScene = (props: SplashSceneProps) => {
  const { clock } = props;
  const screen = useWindowDimensions();
  const discCenterX = screen.width / 2 + (DISC_CENTER_X - 50) * GRID_UNIT;
  const disc = toDiscGeometry(screen.width, screen.height, discCenterX, screen.height / 2);
  const styles = getStyles(LIGHT_THEME, disc);
  const discStyle = useAnimatedStyle(() => ({
    transform: [{ scale: sampleKeyframes(clock.get(), DISC_TRACK, DISC_EASING) }],
  }));

  return (
    <View style={styles.mainContainer} testID={`${SCOPE}.scene`}>
      <Animated.View style={[styles.disc, discStyle]} />
      <View style={styles.markContainer}>
        {SPEED_LINES.map((line) => (
          <SpeedLine {...line} clock={clock} key={line.y} styles={styles} />
        ))}
        {DASHES.map((dash) => (
          <Dash {...dash} clock={clock} key={dash.x} styles={styles} />
        ))}
        <Arrow clock={clock} styles={styles} />
        <View style={styles.nameContainer}>
          {BEATS.map((beat) => (
            <Beat
              clock={clock}
              delayMs={beat.delayMs}
              key={beat.id}
              styles={styles}
              text={beat.text}
              textStyle={beat.isLast ? styles.lastBeat : undefined}
            />
          ))}
        </View>
      </View>
    </View>
  );
};
