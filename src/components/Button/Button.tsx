import { ActivityIndicator, Pressable, Text } from 'react-native';

import { getStyles } from './styles';
import { ButtonVariant } from './types';
import { useTheme } from '../../core/theme';

interface ButtonProps {
  label: string;
  testID: string;
  variant?: ButtonVariant;
  isDisabled?: boolean;
  /** Shows a spinner in place of the label and ignores presses until the action settles. */
  isLoading?: boolean;
  /** Needed only when the label does not say what the button does on its own. */
  accessibilityLabel?: string;
  onPress: () => void;
}

/** Pill button for any action, its variant set by its weight in the screen (design/components/Button.md). */
export const Button = (props: ButtonProps) => {
  const theme = useTheme();
  const variant = props.variant ?? ButtonVariant.PRIMARY;
  const styles = getStyles(theme, variant);
  const isInactive = props.isDisabled === true || props.isLoading === true;

  const renderContent = () => {
    if (props.isLoading === true) {
      return <ActivityIndicator color={styles.label.color} testID={`${props.testID}.spinner`} />;
    }

    return <Text style={styles.label}>{props.label}</Text>;
  };

  return (
    <Pressable
      accessibilityLabel={props.accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled: isInactive, busy: props.isLoading === true }}
      disabled={isInactive}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.container,
        pressed && styles.pressed,
        props.isDisabled === true && styles.disabled,
      ]}
      testID={props.testID}
    >
      {renderContent()}
    </Pressable>
  );
};
