import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';

const CLOSE_ICON_SIZE = 20;

interface FormHeaderProps {
  title: string;
  /** Scope of the screen: the button is `<scope>.close_button`. */
  scope: string;
  onClose: () => void;
}

/** The title of the form and its close button (design/screens/ProposerTrajet.html). */
export const FormHeader = (props: FormHeaderProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title} testID={`${props.scope}.title`}>
        {props.title}
      </Text>
      <Pressable
        accessibilityLabel={FR.proposeTrip.close}
        accessibilityRole="button"
        onPress={props.onClose}
        style={styles.closeButton}
        testID={`${props.scope}.close_button`}
      >
        <Svg fill="none" height={CLOSE_ICON_SIZE} viewBox="0 0 24 24" width={CLOSE_ICON_SIZE}>
          <Path
            d="M6 6l12 12M18 6L6 18"
            stroke={theme.color.ink}
            strokeLinecap="round"
            strokeWidth={2}
          />
        </Svg>
      </Pressable>
    </View>
  );
};
