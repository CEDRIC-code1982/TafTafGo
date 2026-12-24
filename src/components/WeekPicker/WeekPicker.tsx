import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import type { WeekOption } from './types';
import { useTheme } from '../../core/theme';
import type { WorkWeekId } from '@taftafgo/domain/types';

interface WeekPickerProps {
  weeks: WeekOption[];
  /** Scope of the screen: each week is `<scope>.week_<id>`. */
  scope: string;
  isDisabled?: boolean;
  onSelect: (weekId: WorkWeekId) => void;
}

/** « Cette semaine » and « Semaine prochaine », one chip each. */
export const WeekPicker = (props: WeekPickerProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View accessibilityRole="radiogroup" style={styles.weeksContainer}>
      {props.weeks.map((week) => (
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: week.isSelected }}
          disabled={props.isDisabled === true}
          key={week.id}
          onPress={() => props.onSelect(week.id)}
          style={[styles.weekButton, week.isSelected ? styles.selectedWeek : styles.week]}
          testID={`${props.scope}.week_${week.id}`}
        >
          <Text style={week.isSelected ? styles.selectedText : styles.weekText}>{week.label}</Text>
        </Pressable>
      ))}
    </View>
  );
};
