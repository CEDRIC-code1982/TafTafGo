import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import type { GroupOption } from './types';
import { useTheme } from '../../core/theme';

interface GroupPickerProps {
  groups: GroupOption[];
  /** Scope of the screen: each group is `<scope>.group_<id>`. */
  scope: string;
  /** What the groups are picked for, when the screen does not already say it. */
  legend?: string;
  isDisabled?: boolean;
  onSelect: (groupId: string) => void;
}

/** The groups of the user, one chip each, for someone who belongs to more than one. */
export const GroupPicker = (props: GroupPickerProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.container}>
      {props.legend !== undefined && <Text style={styles.legend}>{props.legend}</Text>}
      <View accessibilityRole="radiogroup" style={styles.groupsContainer}>
        {props.groups.map((group) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: group.isSelected }}
            disabled={props.isDisabled === true}
            key={group.id}
            onPress={() => props.onSelect(group.id)}
            style={[styles.groupButton, group.isSelected ? styles.selectedGroup : styles.group]}
            testID={`${props.scope}.group_${group.id}`}
          >
            <Text style={group.isSelected ? styles.selectedText : styles.groupText}>
              {group.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
};
