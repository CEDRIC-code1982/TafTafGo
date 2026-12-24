import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import type { MonthTripItem } from '../../types';

interface MonthTripRowProps {
  trip: MonthTripItem;
  /** Scope of the screen: the row is `<scope>.trip_<trip id>`. */
  scope: string;
  /** The first row of the list has no line above it. */
  isFirst?: boolean;
}

/** One validated trip: its day, whose car it was, how it was shared, and what it changed for me. */
export const MonthTripRow = (props: MonthTripRowProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const testID = `${props.scope}.trip_${props.trip.id}`;

  return (
    <View
      accessibilityLabel={props.trip.accessibilityLabel}
      accessible
      style={[styles.container, props.isFirst !== true && styles.separator]}
      testID={testID}
    >
      <View style={styles.dayContainer}>
        <Text style={styles.weekday}>{props.trip.weekday}</Text>
        <Text style={styles.dayNumber}>{props.trip.dayNumber}</Text>
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title} testID={`${testID}.title`}>
          {props.trip.title}
        </Text>
        <Text style={styles.details} testID={`${testID}.details`}>
          {props.trip.details}
        </Text>
        {props.trip.lateNote !== null && (
          <Text style={styles.details} testID={`${testID}.late_note`}>
            {props.trip.lateNote}
          </Text>
        )}
      </View>
      <Text
        style={[styles.amount, props.trip.isOwedToMe && styles.owedAmount]}
        testID={`${testID}.amount`}
      >
        {props.trip.amount}
      </Text>
    </View>
  );
};
