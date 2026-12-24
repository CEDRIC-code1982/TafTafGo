import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { useTheme } from '../../../../../../core/theme';
import type { GroupDepartureItem } from '../../types';

interface GroupDepartureCardProps {
  group: GroupDepartureItem;
  scope: string;
}

/** What deleting the account does in one group, one sentence per consequence. */
export const GroupDepartureCard = (props: GroupDepartureCardProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);
  const testID = `${props.scope}.group_${props.group.id}`;

  return (
    <View style={styles.container} testID={testID}>
      <Text accessibilityRole="header" style={styles.name}>
        {props.group.name}
      </Text>
      {props.group.lines.map((line) => (
        <Text key={line.id} style={styles.line} testID={`${testID}.${line.id}`}>
          {line.text}
        </Text>
      ))}
    </View>
  );
};
