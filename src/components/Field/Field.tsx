import { useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../core/theme';

interface FieldProps {
  label: string;
  value: string;
  /** Base of the testIDs: the input is `<testID>_input`, its error `<testID>_error`. */
  testID: string;
  help?: string;
  /** Says how to fix the value; it replaces the help while shown. */
  error?: string;
  isDisabled?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  /** None by default, as for an e-mail; « words » for a first name or a group name. */
  autoCapitalize?: TextInputProps['autoCapitalize'];
  /** Characters the input takes at most, e.g. the digits of a code. */
  maxLength?: number;
  /** A code to type or read out: large, centered and spaced out. */
  isCode?: boolean;
  /** Hides what is typed, as for a password. */
  isSecret?: boolean;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  onSubmitEditing?: () => void;
}

/** Text input with its label above and its help or error below (design/components/Field.md). */
export const Field = (props: FieldProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const [isFocused, setIsFocused] = useState(false);
  const hasError = props.error !== undefined;

  const handleBlur = () => {
    setIsFocused(false);
    props.onBlur?.();
  };

  const renderNote = () => {
    if (hasError) {
      return (
        <Text style={styles.error} testID={`${props.testID}_error`}>
          {props.error}
        </Text>
      );
    }
    if (props.help !== undefined) {
      return <Text style={styles.help}>{props.help}</Text>;
    }

    return null;
  };

  return (
    <View style={styles.container}>
      <Text nativeID={`${props.testID}_label`} style={styles.label}>
        {props.label}
      </Text>
      <TextInput
        accessibilityLabel={props.label}
        accessibilityLabelledBy={`${props.testID}_label`}
        autoCapitalize={props.autoCapitalize ?? 'none'}
        autoComplete={props.autoComplete}
        autoCorrect={false}
        editable={props.isDisabled !== true}
        keyboardType={props.keyboardType}
        maxLength={props.maxLength}
        onBlur={handleBlur}
        onChangeText={props.onChangeText}
        onFocus={() => setIsFocused(true)}
        onSubmitEditing={props.onSubmitEditing}
        secureTextEntry={props.isSecret}
        style={[
          styles.input,
          props.isCode === true && styles.code,
          isFocused && styles.focused,
          hasError && styles.invalid,
          props.isDisabled === true && styles.disabled,
        ]}
        testID={`${props.testID}_input`}
        textContentType={props.textContentType}
        value={props.value}
      />
      {renderNote()}
    </View>
  );
};
