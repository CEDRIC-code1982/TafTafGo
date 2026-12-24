import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';

interface ActionErrorBannerProps {
  message: string;
  testID: string;
}

/** Why the last action was refused, read out by screen readers as soon as it shows. */
export const ActionErrorBanner = (props: ActionErrorBannerProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View accessibilityLiveRegion="polite" style={styles.container} testID={props.testID}>
      <Text style={styles.message}>{props.message}</Text>
    </View>
  );
};
