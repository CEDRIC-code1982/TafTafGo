import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { SplitPreviewText } from '../../types';

interface SplitPreviewCardProps {
  preview: SplitPreviewText;
  testID: string;
}

/** What each one pays if the car fills up, the shares in bold (design/screens/ProposerTrajet.html). */
export const SplitPreviewCard = (props: SplitPreviewCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View accessibilityLiveRegion="polite" style={styles.container} testID={props.testID}>
      <Text style={styles.title}>{FR.proposeTrip.previewTitle}</Text>
      <Text style={styles.text}>
        {props.preview.lead}
        <Text style={styles.emphasis}>{props.preview.emphasis}</Text>
        {props.preview.tail}
      </Text>
    </View>
  );
};
