import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import type { OpenMonthItem } from '../../types';

interface OpenMonthCardProps {
  month: OpenMonthItem;
  /** Scope of the screen: the card is `<scope>.month_<month>`. */
  scope: string;
}

/** Where the user stands in a month not closed yet: what they would owe, or be owed, today. */
export const OpenMonthCard = (props: OpenMonthCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const testID = `${props.scope}.month_${props.month.id}`;

  return (
    <View style={styles.container} testID={testID}>
      <Text accessibilityRole="header" style={styles.eyebrow}>
        {props.month.title}
      </Text>
      <View accessible style={styles.balanceContainer}>
        <Text style={styles.intro}>{props.month.intro}</Text>
        <Text style={styles.amount} testID={`${testID}.amount`}>
          {props.month.amount}
        </Text>
      </View>
      <Text style={styles.details}>{props.month.details}</Text>
      {props.month.pendingTrips !== null && (
        <Text style={styles.details} testID={`${testID}.pending_trips`}>
          {props.month.pendingTrips}
        </Text>
      )}
    </View>
  );
};
