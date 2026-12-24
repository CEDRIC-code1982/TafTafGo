import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { MonthSummaryItem } from '../../types';

interface MonthSummaryCardProps {
  summary: MonthSummaryItem;
  /** Scope of the screen: the card is `<scope>.summary`. */
  scope: string;
}

/** What the user owes as a passenger, what they are owed as a driver, and their balance. */
export const MonthSummaryCard = (props: MonthSummaryCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const testID = `${props.scope}.summary`;

  return (
    <View style={styles.container} testID={testID}>
      <View accessible style={styles.lineContainer}>
        <Text style={styles.label}>{props.summary.passengerLabel}</Text>
        <Text style={styles.lineAmount} testID={`${testID}.passenger_amount`}>
          {props.summary.passengerAmount}
        </Text>
      </View>
      <View accessible style={styles.lineContainer}>
        <Text style={styles.label}>{props.summary.driverLabel}</Text>
        <Text style={styles.lineAmount} testID={`${testID}.driver_amount`}>
          {props.summary.driverAmount}
        </Text>
      </View>
      <View accessible style={styles.balanceContainer}>
        <Text style={styles.balanceLabel}>{FR.monthTrips.balance}</Text>
        <Text style={styles.balanceAmount} testID={`${testID}.balance_amount`}>
          {props.summary.balanceAmount}
        </Text>
      </View>
    </View>
  );
};
