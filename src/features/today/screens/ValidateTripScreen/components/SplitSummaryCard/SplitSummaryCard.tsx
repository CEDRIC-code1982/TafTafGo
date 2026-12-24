import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import type { SplitSummary } from '../../types';

interface SplitSummaryCardProps {
  split: SplitSummary;
  testID: string;
}

/** The split between the people ticked, then who owes what (design/screens/ValiderTrajet.html). */
export const SplitSummaryCard = (props: SplitSummaryCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View accessibilityLiveRegion="polite" style={styles.container} testID={props.testID}>
      <Text style={styles.text}>
        {props.split.text}
        <Text style={styles.emphasis}>{props.split.emphasis}</Text>
      </Text>
      <Text style={styles.explanation}>{props.split.explanation}</Text>
    </View>
  );
};
