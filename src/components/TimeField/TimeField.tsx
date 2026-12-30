import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Keyboard, Platform, Pressable, Text, View } from 'react-native';

import { TimeSheet } from './components/TimeSheet';
import { toPickerDate, toTimeValue } from './helper';
import { getStyles } from './styles';
import { useTheme } from '../../core/theme';
import { FR } from '../../locales';

interface TimeFieldProps {
  label: string;
  /** « 08:05 », on 24 hours. */
  value: string;
  /** Base of the testIDs: the control is `<testID>_button`, its error `<testID>_error`. */
  testID: string;
  /** Says how to fix the value. */
  error?: string;
  isDisabled?: boolean;
  /** Called once per time picked, never when the picker is left without validating. */
  onChange: (value: string) => void;
}

/**
 * Time picked with the phone's own control (design/components/TimeField.md): the clock dialog of
 * Android, the wheels of iOS in a sheet, since iOS has no dialog of its own.
 */
export const TimeField = (props: TimeFieldProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const hasError = props.error !== undefined;
  const isDisabled = props.isDisabled === true;

  const handlePress = () => {
    Keyboard.dismiss();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        is24Hour: true,
        mode: 'time',
        negativeButton: { label: FR.common.cancel },
        onValueChange: (_event, date) => props.onChange(toTimeValue(date)),
        positiveButton: { label: FR.common.ok },
        value: toPickerDate(props.value),
      });

      return;
    }
    setIsSheetOpen(true);
  };

  const handleConfirm = (value: string) => {
    setIsSheetOpen(false);
    props.onChange(value);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{props.label}</Text>
      <Pressable
        accessibilityLabel={props.label}
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled }}
        accessibilityValue={{ text: props.value }}
        disabled={isDisabled}
        onPress={handlePress}
        style={({ pressed }) => [
          styles.control,
          (pressed || isSheetOpen) && styles.active,
          hasError && styles.invalid,
          isDisabled && styles.disabled,
        ]}
        testID={`${props.testID}_button`}
      >
        <Text style={[styles.value, isDisabled && styles.disabledValue]}>{props.value}</Text>
      </Pressable>
      {hasError && (
        <Text style={styles.error} testID={`${props.testID}_error`}>
          {props.error}
        </Text>
      )}
      {isSheetOpen && (
        <TimeSheet
          onCancel={() => setIsSheetOpen(false)}
          onConfirm={handleConfirm}
          testID={`${props.testID}_sheet`}
          title={props.label}
          value={props.value}
        />
      )}
    </View>
  );
};
