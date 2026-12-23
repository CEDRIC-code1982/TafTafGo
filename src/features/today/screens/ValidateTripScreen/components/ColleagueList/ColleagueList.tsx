import { Pressable, Text, View } from 'react-native';

import { getStyles } from './styles';
import { Avatar } from '../../../../../../components/Avatar';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { ColleagueItem, ColleagueListContent } from '../../types';

interface ColleagueListProps {
  content: ColleagueListContent;
  /** Scope of the screen: each colleague is `<scope>.colleague_<id>`. */
  scope: string;
  isDisabled?: boolean;
  onAdd: (memberId: string) => void;
}

/** The colleagues who had no seat: a tap counts one aboard. */
export const ColleagueList = (props: ColleagueListProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderColleague = (item: ColleagueItem, index: number) => {
    const isDisabled = props.isDisabled === true || item.isDisabled;

    return (
      <Pressable
        accessibilityLabel={item.note === null ? item.name : `${item.name}, ${item.note}`}
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        key={item.id}
        onPress={() => props.onAdd(item.id)}
        style={[
          styles.rowContainer,
          index > 0 && styles.separator,
          isDisabled && styles.disabledRow,
        ]}
        testID={`${props.scope}.colleague_${item.id}`}
      >
        <Avatar initial={item.initial} name={item.name} />
        <View style={styles.nameContainer}>
          <Text numberOfLines={1} style={styles.name}>
            {item.name}
          </Text>
          {item.note !== null && <Text style={styles.note}>{item.note}</Text>}
        </View>
        {!isDisabled && <Text style={styles.addSymbol}>+</Text>}
      </Pressable>
    );
  };

  return (
    <View style={styles.container} testID={`${props.scope}.colleagues`}>
      <Text accessibilityRole="header" style={styles.title}>
        {FR.validateTrip.colleagues}
      </Text>
      {props.content.items.length > 0 && (
        <View style={styles.listContainer}>{props.content.items.map(renderColleague)}</View>
      )}
      {props.content.notice !== null && (
        <Text
          accessibilityLiveRegion="polite"
          style={styles.note}
          testID={`${props.scope}.colleagues_note`}
        >
          {props.content.notice}
        </Text>
      )}
    </View>
  );
};
