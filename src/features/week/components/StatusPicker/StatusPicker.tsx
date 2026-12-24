import { Pressable, Text, View } from 'react-native';

import { getSegmentStyles, getStyles } from './styles';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { DayStatus } from '@taftafgo/domain/types';

const SEGMENTS = [
  { status: DayStatus.REMOTE, id: 'remote', label: FR.dayStatus.remote },
  { status: DayStatus.PASSENGER, id: 'passenger', label: FR.dayStatus.passenger },
  { status: DayStatus.DRIVER, id: 'driver', label: FR.dayStatus.drive },
];

interface StatusPickerProps {
  /** The day the choice is about, read by a screen reader. */
  accessibilityLabel: string;
  /** Scope of the day: each choice is `<scope>.<choice>_button`. */
  scope: string;
  /** Null when nothing is chosen for the day. */
  selectedStatus: DayStatus | null;
  isDisabled?: boolean;
  onSelect: (status: DayStatus) => void;
}

/** « Télétravail », « Passager » or « Je conduis »: what someone plans for a day. */
export const StatusPicker = (props: StatusPickerProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderSegment = (segment: (typeof SEGMENTS)[number]) => {
    const isSelected = segment.status === props.selectedStatus;
    const segmentStyles = getSegmentStyles(theme, segment.status, isSelected);

    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: isSelected, disabled: props.isDisabled === true }}
        disabled={props.isDisabled === true}
        key={segment.id}
        onPress={() => props.onSelect(segment.status)}
        style={segmentStyles.segment}
        testID={`${props.scope}.${segment.id}_button`}
      >
        <Text style={segmentStyles.segmentText}>{segment.label}</Text>
      </Pressable>
    );
  };

  return (
    <View
      accessibilityLabel={props.accessibilityLabel}
      accessibilityRole="radiogroup"
      style={styles.segmentsContainer}
    >
      {SEGMENTS.map(renderSegment)}
    </View>
  );
};
