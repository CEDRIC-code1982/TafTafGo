import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { getStyles } from './styles';
import { Avatar, AvatarTone } from '../../../../../../components/Avatar';
import { Chip, ChipVariant } from '../../../../../../components/Chip';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { AttendanceItem } from '../../types';

const CHECK_ICON_SIZE = 16;

interface AttendanceCardProps {
  title: string;
  driverInitial: string;
  attendees: AttendanceItem[];
  /** Scope of the screen: each passenger is `<scope>.passenger_<id>`. */
  scope: string;
  isDisabled?: boolean;
  onToggle: (memberId: string) => void;
}

interface AttendanceRowProps {
  item: AttendanceItem;
  testID: string;
  isDisabled: boolean;
  onPress: () => void;
}

const AttendanceRow = (props: AttendanceRowProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const label =
    props.item.note === null ? props.item.name : `${props.item.name}, ${props.item.note}`;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: props.item.isAboard, disabled: props.isDisabled }}
      disabled={props.isDisabled}
      onPress={props.onPress}
      style={[styles.rowContainer, styles.separator]}
      testID={props.testID}
    >
      <View style={!props.item.isAboard && styles.absentAvatar}>
        <Avatar initial={props.item.initial} name={props.item.name} />
      </View>
      <View style={styles.nameContainer}>
        <Text numberOfLines={1} style={[styles.name, !props.item.isAboard && styles.absentName]}>
          {props.item.name}
        </Text>
        {props.item.note !== null && <Text style={styles.note}>{props.item.note}</Text>}
      </View>
      <View style={[styles.checkbox, props.item.isAboard && styles.checkedCheckbox]}>
        {props.item.isAboard && (
          <Svg fill="none" height={CHECK_ICON_SIZE} viewBox="0 0 24 24" width={CHECK_ICON_SIZE}>
            <Path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke={theme.color.onPrimary}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={3}
            />
          </Svg>
        )}
      </View>
    </Pressable>
  );
};

/** The people of the car, the driver first: each passenger is ticked when they rode. */
export const AttendanceCard = (props: AttendanceCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderAttendee = (item: AttendanceItem) => (
    <AttendanceRow
      isDisabled={props.isDisabled === true || item.isDisabled}
      item={item}
      key={item.id}
      onPress={() => props.onToggle(item.id)}
      testID={`${props.scope}.passenger_${item.id}`}
    />
  );

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title} testID={`${props.scope}.section_title`}>
        {props.title}
      </Text>
      <View style={styles.listContainer} testID={`${props.scope}.list`}>
        <View style={styles.rowContainer}>
          <Avatar
            initial={props.driverInitial}
            name={FR.validateTrip.me}
            tone={AvatarTone.PRIMARY}
          />
          <Text style={[styles.name, styles.nameContainer]}>{FR.validateTrip.me}</Text>
          <Chip label={FR.validateTrip.driver} variant={ChipVariant.DRIVER} />
        </View>
        {props.attendees.map(renderAttendee)}
      </View>
      {props.attendees.length === 0 && (
        <Text style={styles.note} testID={`${props.scope}.nobody_note`}>
          {FR.validateTrip.nobodyRegistered}
        </Text>
      )}
    </View>
  );
};
