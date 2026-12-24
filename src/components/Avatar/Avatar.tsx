import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { AvatarSize, AvatarTone } from './types';
import { useTheme } from '../../core/theme';

interface AvatarProps {
  /** The letter shown in the circle. */
  initial: string;
  /** The full name, read by assistive technologies in place of the initial. */
  name: string;
  size?: AvatarSize;
  tone?: AvatarTone;
  testID?: string;
}

/** Round badge with the initial of a member; assistive technologies read the full name. */
export const Avatar = (props: AvatarProps) => {
  const theme = useTheme();
  const styles = getStyles(theme, props.size ?? AvatarSize.MEDIUM, props.tone ?? AvatarTone.ACCENT);

  return (
    <View
      accessibilityLabel={props.name}
      accessibilityRole="image"
      accessible
      style={styles.container}
      testID={props.testID}
    >
      <Text style={styles.initial}>{props.initial}</Text>
    </View>
  );
};
