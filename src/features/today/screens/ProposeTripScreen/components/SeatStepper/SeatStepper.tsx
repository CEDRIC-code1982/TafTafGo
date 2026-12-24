import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';

interface SeatStepperProps {
  seats: number;
  /** Scope of the screen: the buttons are `<scope>.fewer_seats_button` and `<scope>.more_seats_button`. */
  scope: string;
  isFewerDisabled: boolean;
  isMoreDisabled: boolean;
  isDisabled?: boolean;
  onFewer: () => void;
  onMore: () => void;
}

interface StepButtonProps {
  label: string;
  symbol: string;
  testID: string;
  isDisabled: boolean;
  onPress: () => void;
}

const StepButton = (props: StepButtonProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <Pressable
      accessibilityLabel={props.label}
      accessibilityRole="button"
      accessibilityState={{ disabled: props.isDisabled }}
      disabled={props.isDisabled}
      onPress={props.onPress}
      style={[styles.stepButton, props.isDisabled && styles.disabledStepButton]}
      testID={props.testID}
    >
      <Text style={styles.stepSymbol}>{props.symbol}</Text>
    </Pressable>
  );
};

/** The passenger seats offered, one less or one more (design/screens/ProposerTrajet.html). */
export const SeatStepper = (props: SeatStepperProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.container}>
      <Text nativeID={`${props.scope}.seats_label`} style={styles.label}>
        {FR.proposeTrip.seats}
      </Text>
      <View accessibilityLabelledBy={`${props.scope}.seats_label`} style={styles.stepperContainer}>
        <StepButton
          isDisabled={props.isFewerDisabled || props.isDisabled === true}
          label={FR.proposeTrip.fewerSeats}
          onPress={props.onFewer}
          symbol="−"
          testID={`${props.scope}.fewer_seats_button`}
        />
        <Text style={styles.value} testID={`${props.scope}.seats`}>
          {props.seats}
        </Text>
        <StepButton
          isDisabled={props.isMoreDisabled || props.isDisabled === true}
          label={FR.proposeTrip.moreSeats}
          onPress={props.onMore}
          symbol="+"
          testID={`${props.scope}.more_seats_button`}
        />
      </View>
    </View>
  );
};
