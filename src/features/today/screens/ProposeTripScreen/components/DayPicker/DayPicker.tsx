import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { DayOption } from '../../types';

interface DayPickerProps {
  days: DayOption[];
  /** Scope of the screen: each day is `<scope>.day_<date>`. */
  scope: string;
  isDisabled?: boolean;
  onSelect: (dayId: string) => void;
}

/** The 5 workdays of the week, past ones greyed out (design/screens/ProposerTrajet.html). */
export const DayPicker = (props: DayPickerProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const getDayStyles = (day: DayOption) => {
    if (day.isPast) {
      return { button: styles.pastDay, text: styles.pastText };
    }
    if (day.isSelected) {
      return { button: styles.selectedDay, text: styles.selectedText };
    }

    return { button: styles.day, text: styles.dayText };
  };

  return (
    <View style={styles.container}>
      <Text style={styles.legend}>{FR.proposeTrip.day}</Text>
      <View accessibilityRole="radiogroup" style={styles.daysContainer}>
        {props.days.map((day) => {
          const dayStyles = getDayStyles(day);

          return (
            <Pressable
              accessibilityLabel={day.accessibilityLabel}
              accessibilityRole="radio"
              accessibilityState={{ checked: day.isSelected, disabled: day.isPast }}
              disabled={day.isPast || props.isDisabled === true}
              key={day.id}
              onPress={() => props.onSelect(day.id)}
              style={[styles.dayButton, dayStyles.button]}
              testID={`${props.scope}.day_${day.id}`}
            >
              <Text style={[styles.weekday, dayStyles.text]}>{day.weekdayLabel}</Text>
              <Text style={[styles.dayNumber, dayStyles.text]}>{day.dayNumber}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};
