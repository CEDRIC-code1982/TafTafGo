import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { Avatar, AvatarTone } from '../../../../../../components/Avatar';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { GroupMemberItem } from '../../types';

interface MemberListProps {
  members: GroupMemberItem[];
  /** Scope of the screen: each member is `<scope>.member_<id>`. */
  scope: string;
}

/** Everyone who belongs to the group, its admin marked as such. */
export const MemberList = (props: MemberListProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  const renderMember = (member: GroupMemberItem, index: number) => (
    <View
      accessibilityLabel={member.isAdmin ? `${member.name}, ${FR.group.admin}` : member.name}
      accessible
      key={member.id}
      style={[styles.memberContainer, index > 0 && styles.separator]}
      testID={`${props.scope}.member_${member.id}`}
    >
      <Avatar
        initial={member.initial}
        name={member.name}
        tone={member.isAdmin ? AvatarTone.PRIMARY : AvatarTone.ACCENT}
      />
      <Text numberOfLines={1} style={styles.name}>
        {member.name}
      </Text>
      {member.isAdmin && <Text style={styles.role}>{FR.group.admin}</Text>}
    </View>
  );

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {FR.group.members}
      </Text>
      <View style={styles.listContainer} testID={`${props.scope}.list`}>
        {props.members.map(renderMember)}
      </View>
    </View>
  );
};
