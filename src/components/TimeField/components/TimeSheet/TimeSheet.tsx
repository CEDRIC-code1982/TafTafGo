import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../core/theme';
import { FR } from '../../../../locales';
import { Button, ButtonVariant } from '../../../Button';
import { toPickerDate, toTimeValue } from '../../helper';

// The app is in French only, and this locale is what puts the wheels on 24 hours.
const PICKER_LOCALE = 'fr-FR';

interface TimeSheetProps {
  title: string;
  /** The time the wheels open on, « 08:05 ». */
  value: string;
  /** Base of the testIDs: `<testID>_picker`, `<testID>_ok_button`, `<testID>_cancel_button`. */
  testID: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}

/** Bottom sheet with the time wheels of iOS: the time is handed over on « OK » only. */
export const TimeSheet = (props: TimeSheetProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const [draft, setDraft] = useState(() => toPickerDate(props.value));

  return (
    <Modal animationType="fade" onRequestClose={props.onCancel} transparent visible>
      <View style={styles.mainContainer}>
        <Pressable
          accessible={false}
          onPress={props.onCancel}
          style={styles.backdrop}
          testID={`${props.testID}_backdrop`}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={props.onCancel}
          style={styles.sheet}
          testID={props.testID}
        >
          <Text accessibilityRole="header" style={styles.title}>
            {props.title}
          </Text>
          <DateTimePicker
            display="spinner"
            locale={PICKER_LOCALE}
            mode="time"
            onValueChange={(_event, date) => setDraft(date)}
            style={styles.picker}
            testID={`${props.testID}_picker`}
            textColor={theme.color.ink}
            themeVariant={theme.scheme}
            value={draft}
          />
          <View style={styles.buttonsContainer}>
            <View style={styles.buttonContainer}>
              <Button
                label={FR.common.cancel}
                onPress={props.onCancel}
                testID={`${props.testID}_cancel_button`}
                variant={ButtonVariant.OUTLINE}
              />
            </View>
            <View style={styles.buttonContainer}>
              <Button
                label={FR.common.ok}
                onPress={() => props.onConfirm(toTimeValue(draft))}
                testID={`${props.testID}_ok_button`}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};
