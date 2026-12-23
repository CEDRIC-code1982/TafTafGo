import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import { Button, ButtonVariant } from '../../../../../../components/Button';
import { Chip } from '../../../../../../components/Chip';
import { useTheme } from '../../../../../../core/theme';
import { DayActionKind, type DayAction, type DayRowItem } from '../../types';
import type { LocalDate } from '@taftafgo/domain/types';

interface DayRowProps {
  day: DayRowItem;
  /** Scope of the screen: the row is `<scope>.day_<date>`. */
  scope: string;
  onOpen: (date: LocalDate) => void;
  onPropose: (date: LocalDate) => void;
}

/** A day of the week: touching it opens it, its button goes straight to the next step. */
export const DayRow = (props: DayRowProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const day = props.day;
  const testID = `${props.scope}.day_${day.date}`;

  const renderAction = (action: DayAction) => {
    const handlePress = action.kind === DayActionKind.PROPOSE ? props.onPropose : props.onOpen;

    return (
      <Button
        accessibilityLabel={action.accessibilityLabel}
        label={action.label}
        onPress={() => handlePress(day.date)}
        testID={`${testID}.${action.kind}_button`}
        variant={ButtonVariant.TONAL}
      />
    );
  };

  return (
    <View
      style={[styles.mainContainer, day.isToday && styles.today, day.isPast && styles.past]}
      testID={`${testID}.container`}
    >
      <Pressable
        accessibilityLabel={day.accessibilityLabel}
        accessibilityRole={day.isPast ? 'text' : 'button'}
        disabled={day.isPast}
        onPress={() => props.onOpen(day.date)}
        style={({ pressed }) => [styles.dayContainer, pressed && styles.pressed]}
        testID={testID}
      >
        <View style={styles.dateContainer}>
          <Text style={styles.weekday}>{day.weekday}</Text>
          <Text style={styles.dayNumber}>{day.dayNumber}</Text>
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title} testID={`${testID}.title`}>
            {day.title}
          </Text>
          {day.detail !== null && (
            <Text style={styles.detail} testID={`${testID}.detail`}>
              {day.detail}
            </Text>
          )}
        </View>
        {day.chip !== null && (
          <Chip label={day.chip.label} testID={`${testID}.chip`} variant={day.chip.variant} />
        )}
      </Pressable>
      {day.action !== null && renderAction(day.action)}
    </View>
  );
};
