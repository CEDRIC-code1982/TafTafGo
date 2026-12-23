import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert } from 'react-native';

import { GroupView } from './GroupView';
import { useGroupViewModel } from './hooks/useGroupViewModel';
import { FR } from '../../../../locales';
import type { RootStackParamList, TabParamList } from '../../../../navigation/types';

type GroupScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Group'>,
  NativeStackScreenProps<RootStackParamList>
>;

/**
 * Container of the screen of a group: wires its ViewModel to its View and to the navigation, which
 * holds the group to show. Replacing a code that still works asks for a confirmation first, in a
 * native alert: the colleagues who have not used it yet would be turned away.
 */
export const GroupScreen = (props: GroupScreenProps) => {
  const viewModel = useGroupViewModel(props.route.params?.groupId);

  const handleReplace = () => {
    Alert.alert(FR.invitation.replaceTitle, FR.invitation.replaceWarning, [
      { text: FR.invitation.replaceDismiss, style: 'cancel' },
      { text: FR.invitation.replaceConfirm, style: 'destructive', onPress: viewModel.onRenew },
    ]);
  };

  return (
    <GroupView
      {...viewModel}
      onOpenOtherGroup={() => props.navigation.navigate('OtherGroup')}
      onReplace={handleReplace}
      onSelectGroup={(groupId) => props.navigation.setParams({ groupId })}
    />
  );
};
