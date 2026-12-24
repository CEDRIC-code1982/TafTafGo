import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from 'react-native';

import { GroupView } from './GroupView';
import { useGroupViewModel } from './hooks/useGroupViewModel';
import type { GroupMemberItem, LeaveRequest } from './types';
import { FR } from '../../../../locales';
import type { RootStackParamList, TabParamList } from '../../../../navigation/types';

type GroupScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Group'>,
  NativeStackScreenProps<RootStackParamList>
>;

/**
 * Container of the screen of a group: wires its ViewModel to its View and to the navigation, which
 * holds the group to show. Replacing a code that still works asks for a confirmation first, in a
 * native alert: the colleagues who have not used it yet would be turned away. So do leaving the
 * group and removing a member.
 */
export const GroupScreen = (props: GroupScreenProps) => {
  const viewModel = useGroupViewModel(props.route.params?.groupId);

  const handleReplace = () => {
    Alert.alert(FR.invitation.replaceTitle, FR.invitation.replaceWarning, [
      { text: FR.invitation.replaceDismiss, style: 'cancel' },
      { text: FR.invitation.replaceConfirm, style: 'destructive', onPress: viewModel.onRenew },
    ]);
  };

  const handleAskLeave = (request: LeaveRequest) => {
    Alert.alert(FR.group.leaveTitle, request.warning, [
      { text: FR.group.leaveDismiss, style: 'cancel' },
      {
        text: FR.group.leaveConfirm,
        style: 'destructive',
        onPress: () => viewModel.onLeave(request.successorId),
      },
    ]);
  };

  const handleAskRemove = (member: GroupMemberItem) => {
    Alert.alert(FR.group.removeTitle(member.name), FR.group.removeWarning, [
      { text: FR.group.removeDismiss, style: 'cancel' },
      {
        text: FR.group.removeConfirm,
        style: 'destructive',
        onPress: () => viewModel.onRemoveMember(member.id),
      },
    ]);
  };

  return (
    <GroupView
      {...viewModel}
      onAskLeave={handleAskLeave}
      onAskRemove={handleAskRemove}
      onOpenAccount={() => props.navigation.navigate('Account')}
      onOpenOtherGroup={() => props.navigation.navigate('OtherGroup')}
      onReplace={handleReplace}
      onSelectGroup={(groupId) => props.navigation.setParams({ groupId })}
    />
  );
};
