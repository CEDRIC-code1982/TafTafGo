import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getStyles } from './styles';
import { Button, ButtonVariant } from '../../../../../../components/Button';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import { TransferCard } from '../../../../components/TransferCard';
import { PastMonthTone, type PastMonthItem } from '../../types';

const CHEVRON_SIZE = 20;
const CHEVRON_DOWN = 'M6 9l6 6 6-6';
const CHEVRON_UP = 'M6 15l6-6 6 6';

interface PastMonthRowProps {
  month: PastMonthItem;
  /** Scope of the screen: the row is `<scope>.month_<month>_item`. */
  scope: string;
  isExpanded: boolean;
  onOpenTrips: () => void;
  onToggle: () => void;
}

/** One closed month: a line that unfolds the transfers of the group, to read only. */
export const PastMonthRow = (props: PastMonthRowProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const { isExpanded, month, scope } = props;
  const testID = `${scope}.month_${month.id}`;

  // Outside the pressable line: a screen reader would otherwise read it all as one button.
  const renderDetails = () => (
    <View style={styles.detailsContainer} testID={`${testID}.details`}>
      <Text style={styles.note} testID={`${testID}.progress`}>
        {month.progress ?? FR.balances.nothingToSettle}
      </Text>
      {month.transfers.map((transfer) => (
        <TransferCard key={transfer.id} scope={scope} transfer={transfer} />
      ))}
      {month.isToSettle && (
        <Text style={styles.note} testID={`${testID}.to_settle`}>
          {FR.pastMonths.settleFromBalances}
        </Text>
      )}
      {month.tripsLabel !== null && (
        <Button
          label={month.tripsLabel}
          onPress={props.onOpenTrips}
          testID={`${testID}.trips_button`}
          variant={ButtonVariant.TEXT}
        />
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityLabel={month.accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        onPress={props.onToggle}
        style={styles.headerContainer}
        testID={`${testID}_item`}
      >
        <View style={styles.textContainer}>
          <Text style={styles.title} testID={`${testID}.title`}>
            {month.title}
          </Text>
          <Text
            style={[
              styles.status,
              month.tone === PastMonthTone.DUE && styles.dueStatus,
              month.tone === PastMonthTone.SETTLED && styles.settledStatus,
            ]}
            testID={`${testID}.status`}
          >
            {month.status}
          </Text>
        </View>
        <Text style={styles.amount} testID={`${testID}.amount`}>
          {month.amount}
        </Text>
        <Svg
          fill="none"
          height={CHEVRON_SIZE}
          stroke={theme.color.inkMuted}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          viewBox="0 0 24 24"
          width={CHEVRON_SIZE}
        >
          <Path d={isExpanded ? CHEVRON_UP : CHEVRON_DOWN} />
        </Svg>
      </Pressable>
      {isExpanded && renderDetails()}
    </View>
  );
};
