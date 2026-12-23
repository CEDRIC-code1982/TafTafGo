import { Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getStyles } from './styles';
import { useTheme } from '../../core/theme';
import { FR } from '../../locales';

const ICON_SIZE = 20;

interface CloseButtonProps {
  testID: string;
  onPress: () => void;
}

/** The round cross that closes a modal (design/screens/ProposerTrajet.html). */
export const CloseButton = (props: CloseButtonProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <Pressable
      accessibilityLabel={FR.common.close}
      accessibilityRole="button"
      onPress={props.onPress}
      style={styles.button}
      testID={props.testID}
    >
      <Svg fill="none" height={ICON_SIZE} viewBox="0 0 24 24" width={ICON_SIZE}>
        <Path
          d="M6 6l12 12M18 6L6 18"
          stroke={theme.color.ink}
          strokeLinecap="round"
          strokeWidth={2}
        />
      </Svg>
    </Pressable>
  );
};
