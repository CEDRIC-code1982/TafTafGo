import { Text, View } from 'react-native';

import { getStyles } from './styles';
import type { ChipVariant } from './types';
import { useTheme } from '../../core/theme';

interface ChipProps {
  label: string;
  variant: ChipVariant;
  testID?: string;
}

/** Short status label on a card, never pressable (design/components/Chip.md). */
export const Chip = (props: ChipProps) => {
  const theme = useTheme();
  const styles = getStyles(theme, props.variant);

  return (
    <View style={styles.container} testID={props.testID}>
      <Text style={styles.label}>{props.label}</Text>
    </View>
  );
};
