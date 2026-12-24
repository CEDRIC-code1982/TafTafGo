import { Text, View } from 'react-native';

import { getStyles } from './styles';
import { ActionErrorBanner } from '../../../../../../components/ActionErrorBanner';
import { Avatar, AvatarTone } from '../../../../../../components/Avatar';
import { Button, ButtonVariant } from '../../../../../../components/Button';
import { useTheme } from '../../../../../../core/theme';
import { FR } from '../../../../../../locales';
import type { GroupMemberItem } from '../../types';
import type { MemberId } from '@taftafgo/domain/types';

interface MemberListProps {
  /** Why the last member could not be removed, null when there is nothing to say. */
  error: string | null;
  members: GroupMemberItem[];
  /** The member being removed, null when nobody is. */
  removingMemberId: MemberId | null;
  /** Scope of the screen: each member is `<scope>.member_<id>`. */
  scope: string;
  /** Asks to remove a member, which needs a confirmation. */
  onAskRemove: (member: GroupMemberItem) => void;
}

/** Everyone who belongs to the group, its admin marked as such and able to remove the others. */
export const MemberList = (props: MemberListProps) => {
  const theme = useTheme();
  const styles = getStyles(theme);

  // The button stays out of the described part: a screen reader could not reach it inside.
  const renderMember = (member: GroupMemberItem, index: number) => (
    <View key={member.id} style={[styles.memberContainer, index > 0 && styles.separator]}>
      <View
        accessibilityLabel={member.isAdmin ? `${member.name}, ${FR.group.admin}` : member.name}
        accessible
        style={styles.identityContainer}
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
      {member.canRemove && (
        <Button
          accessibilityLabel={FR.group.removeMember(member.name)}
          isDisabled={props.removingMemberId !== null && props.removingMemberId !== member.id}
          isLoading={props.removingMemberId === member.id}
          label={FR.group.remove}
          onPress={() => props.onAskRemove(member)}
          testID={`${props.scope}.remove_${member.id}_button`}
          variant={ButtonVariant.DANGER}
        />
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {FR.group.members}
      </Text>
      {props.error !== null && (
        <ActionErrorBanner message={props.error} testID={`${props.scope}.member_error_banner`} />
      )}
      <View style={styles.listContainer} testID={`${props.scope}.list`}>
        {props.members.map(renderMember)}
      </View>
    </View>
  );
};
