import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { Button, ButtonVariant } from '../../../../../../components/Button';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import { TransferCard } from '../../../../components/TransferCard';
import type { TransferActionItem, TransferItem } from '../../../../types';
import type { ClosedMonthItem } from '../../types';

interface ClosedMonthSectionProps {
  month: ClosedMonthItem;
  /** Scope of the screen: the section is `<scope>.closed_month_<month>`. */
  scope: string;
  onAnswer: (transfer: TransferItem, action: TransferActionItem['action']) => void;
  onOpenTrips: () => void;
}

/** The transfers of a closed month, for the whole group. */
export const ClosedMonthSection = (props: ClosedMonthSectionProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const testID = `${props.scope}.closed_month_${props.month.id}`;

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.headerContainer}>
        <Text accessibilityRole="header" style={styles.title} testID={`${testID}.title`}>
          {props.month.title}
        </Text>
        {props.month.progress !== null && (
          <Text style={styles.progress} testID={`${testID}.progress`}>
            {props.month.progress}
          </Text>
        )}
      </View>
      {props.month.transfers.length === 0 && (
        <Text style={styles.empty} testID={`${testID}.empty`}>
          {FR.balances.nothingToSettle}
        </Text>
      )}
      {props.month.transfers.map((transfer) => (
        <TransferCard
          key={transfer.id}
          onAnswer={(action) => props.onAnswer(transfer, action)}
          scope={props.scope}
          transfer={transfer}
        />
      ))}
      <Button
        label={props.month.tripsLabel}
        onPress={props.onOpenTrips}
        testID={`${testID}.trips_button`}
        variant={ButtonVariant.TEXT}
      />
    </View>
  );
};
