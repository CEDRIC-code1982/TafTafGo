import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getStyles } from './styles';
import { Button } from '../../../../components/Button';
import { useTheme } from '../../../../core/theme';
import { TransferTone, type TransferActionItem, type TransferItem } from '../../types';

const CHECK_SIZE = 16;
const CHECK_STROKE_WIDTH = 2.5;

interface TransferCardProps {
  transfer: TransferItem;
  /** Scope of the screen: the card is `<scope>.transfer_<id>`. */
  scope: string;
  /** Left out where transfers are only read: they come without any action. */
  onAnswer?: (action: TransferActionItem['action']) => void;
}

/** Who pays whom, how far the payment is, and what the user can answer about it. */
export const TransferCard = (props: TransferCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const testID = `${props.scope}.transfer_${props.transfer.id}`;
  const isDue = props.transfer.tone === TransferTone.DUE;
  const isConfirmed = props.transfer.tone === TransferTone.CONFIRMED;
  const statusByTone = {
    [TransferTone.DUE]: styles.dueStatus,
    [TransferTone.WAITING]: styles.waitingStatus,
    [TransferTone.CONFIRMED]: styles.confirmedStatus,
  };

  return (
    <View style={[styles.container, isDue && styles.dueContainer]} testID={testID}>
      <View
        accessibilityLabel={props.transfer.accessibilityLabel}
        accessible
        style={styles.summaryContainer}
      >
        <Text style={[styles.parties, isConfirmed && styles.confirmedText]}>
          <Text style={props.transfer.debtor.isMe && styles.me}>{props.transfer.debtor.name}</Text>
          {' → '}
          <Text style={props.transfer.creditor.isMe && styles.me}>
            {props.transfer.creditor.name}
          </Text>
        </Text>
        <Text style={[styles.amount, isConfirmed && styles.confirmedText]}>
          {props.transfer.amount}
        </Text>
      </View>
      <View style={styles.statusContainer}>
        {isConfirmed && (
          <Svg
            fill="none"
            height={CHECK_SIZE}
            stroke={theme.color.success}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={CHECK_STROKE_WIDTH}
            viewBox="0 0 24 24"
            width={CHECK_SIZE}
          >
            <Path d="M5 12l5 5 9-10" />
          </Svg>
        )}
        <Text
          style={[styles.status, statusByTone[props.transfer.tone]]}
          testID={`${testID}.status`}
        >
          {props.transfer.status}
        </Text>
      </View>
      {props.transfer.hint !== null && <Text style={styles.hint}>{props.transfer.hint}</Text>}
      {props.transfer.error !== null && (
        <View
          accessibilityLiveRegion="polite"
          style={styles.errorBanner}
          testID={`${testID}.error_banner`}
        >
          <Text style={styles.errorText}>{props.transfer.error}</Text>
        </View>
      )}
      {props.transfer.actions.map((item) => (
        <Button
          isDisabled={item.isDisabled}
          isLoading={item.isLoading}
          key={item.action}
          label={item.label}
          onPress={() => props.onAnswer?.(item.action)}
          testID={`${testID}.${item.action}_button`}
          variant={item.variant}
        />
      ))}
    </View>
  );
};
